# Archon Agent Governance and Build Record

**Status:** Working draft; updated 30 December 2026
**Scope:** Archon agentic-software project, Archon LLM pilots, Anchor foundation, and HUD prototype

This document is an operating guide and evidence index for contributors and
coding agents. It is not legal advice, not a completed risk assessment, not a
conformity assessment, and not a claim that Archon complies with any law or
standard. The project is a prototype: no approved Archon v0.0 base model or
production inference service exists. A public website deployment does exist;
the intended model-use context and deployment geography are not approved.

## Instructions for contributors and agents

- Read this file before changing model weights, training data, Anchor semantics,
  inference, audit records, prompts, tool access, persistence, or user-facing
  claims.
- Keep the Archon model implementation separate from Anchor's mathematical
  definition. Do not fill unresolved `Pi`, numerator, threshold, or policy
  semantics by assumption.
- Treat 4LO as a separate, existing project and reference. Do not recreate or
  modify its product unless the user explicitly asks.
- Treat Morgan logo files as owner-provided brand artwork. Do not describe the
  organization as an LLC or imply legal formation unless the owner confirms it.
- Report confirmed evidence separately from proposals, open questions, and
  assumptions. Do not describe a pilot checkpoint as a useful or
  general-purpose model.
- Do not add logging of prompts, raw model output, credentials, or hidden
  chain-of-thought. Prefer minimal, structured decision metadata and digests.
- Before adding external tools, persistent prompt/output storage, or
  state-changing automation, update the threat model, privacy controls, and
  human-approval design first.
- After material changes, use the narrowest authorized verification. Root
  `pnpm run test` and `pnpm run build` cover broad workspace fixtures, and the
  root build runs tests and typechecks before package builds; run them only when
  the user authorizes that broader scope.
- For website-only changes, use the `Project` Run button's site-only workflow;
  it runs the Archon site typecheck, static site tests, and portal build only.
  The root `test` and `build` scripts are not default workflows because their
  broader fixtures can import model code or run synthetic model activity. Run
  those root scripts only when the user explicitly authorizes that scope.
- Model evaluation and training workflow entries are blocked preflights, not
  execution commands. They must remain fail-closed until trusted, exact-scope
  owner authorization and independently enforced aggregate worker-tree resource
  containment exist. Publishing remains a separate human-confirmed Replit
  action; no Project or research workflow may publish.
- Post-merge setup installs the frozen dependency tree but does not mutate the
  development database. Apply schema changes only through an explicitly
  requested, separately reviewed database operation.
- Apply the dated show-your-work convention to every Archon change. State the
  original problem, falsifiable hypothesis (or why it is not applicable),
  equations and assumptions, a worked example, input/output shapes and units,
  reference and changed source paths, exact test commands/counts, expected
  versus measured results, failures and limits, commit/build identity, and
  artifact SHA-256. Use existing Evidence, Labs, Math, and dated-artifact
  conventions; do not add an evidence engine. Keep raw model outputs separate
  from MathCore/ProofGate dispositions using existing approved artifacts; do
  not add prompt/output logging or persistence. Mark unmeasured values null,
  synthetic inputs as synthetic, and do not claim private model reasoning. Before claims
  about direct UTF-8 learning, dynamic patches, ragged INT8, WebGPU, or model
  cartridges, require matched controls, explicit acceptance tests, and
  provenance. See
  `docs/research/2026-12-16-show-your-work-standard.md`.
The 21 December presentation-only header correction restores the square A mark
and compact existing MSC Bigfoot decal across the responsive site headers. It
passed 124 headless-browser assertions across 20 states plus the existing
accessibility/static checks; this is not physical-iPhone validation. See
`docs/research/2026-12-21-mobile-header-branding.md`.
The 21 December v0.2.1 pass fixes sampled theme contrast and shared route
navigation, keeps the full homepage caveats while removing a duplicate status
kicker, and exposes generated source/build identity in footers. Its browser
checks passed 1,938 sampled text-pair comparisons, 56 responsive overflow
states, 96 empty-heading checks, 48 no-JavaScript theme states, and 16 mobile
hit-area checks. The original PWA test driver stopped at a removed homepage
selector; the 27 December consolidation repaired its synchronization waits and
the full offline regression passed again on merged main build
`759fd2e17fc6bf7c79d88c500908204ef8a7dae6`. This verifies the headless
workspace flow only, not physical iPhone/Safari, VoiceOver, or production
behavior. See
`docs/research/2026-12-21-accessibility-design-system-v0.2.1.md`.
The 22 December “Battery is truth” update adds a proposed energy-per-correct-
answer test to the homepage and Math guide. It labels worked calculations as
hypothetical and keeps physical iPhone energy, thermal behavior, and savings
unknown. No training or interactive/browser inference occurred; the required
root suite still exercised its existing bounded synthetic demo-generation test.
See
`docs/research/2026-12-22-battery-is-truth-efficiency-standard.md`.
The 24 December Efficiency Lab v0.1 is an opt-in browser-local paired comparison
of five public diagnostic cases using the existing F32 and INT8-stored bundles.
The latest 15-pair run scored 0/15 exact complete answers for each variant and
15/15 raw-text agreement; the agreement is not correctness. The PWA run reported
zero inference network requests while offline. No weights, training, or model
behavior changed; energy, thermal behavior, and physical iPhone evidence remain
unknown. The site/PWA checks and 201 Python tests passed in the recorded
workspace build. This is a local review-branch checkpoint, not a deployment.
See `docs/research/2026-12-24-archon-efficiency-lab-v0.1.md`.
The 24 December public-portal review fixes Math header clipping and document
order, Support card spacing, route-level brand and Legal-label drift, English
translation notices, and static fallback consistency. Code checkpoint
`1306faaa83af2e393a245389867f479d6e1b3126` passed the root suite (130
Anchor-core tests and 201 Python tests), typecheck, root build, 2,100 sampled
theme contrast pairs, and the 28-state PWA route matrix. The offline run kept
model weights out of the service-worker cache and recorded 0/15 exact answers
per bundle; agreement was 15/15 and is not correctness. Model/evidence hashes
remain pinned, and this review was not pushed, merged, or deployed. Physical
iPhone, Safari, VoiceOver, battery, energy, and thermal evidence remain
unverified. See
`docs/research/2026-12-24-public-portal-consolidation-review.md`.
The 24 December v0.3 local review merges the current GitHub main ancestor on an
isolated branch, aligns static Math navigation and the Legal disclosure date,
archives the unchanged eight-slide research PDF, and adds a non-interactive
Founder’s Collection marked Coming Soon. Code build
`85be72887083a6586f24f086dddd84b456edd195` passed the root build, 2,328 theme
contrast pairs, and the final 28-state offline/PWA matrix; model and PDF hashes
remain unchanged. The owner confirmed creation and release approval for the
embedded presentation artwork; this is not an independent provenance or legal
review. The archive and its tests now reflect that confirmation. The refreshed
root build at `8fc836adc5ed5f00bced9874739ade4a95b2f0aa` and final archive,
routing, and PWA tests passed; build metadata reports `dirty` because the root
build regenerated an unrelated mockup-sandbox index. The review was not pushed
or deployed. Physical-device behavior and energy/thermal results remain
unverified. See
`docs/research/2026-12-24-public-portal-v0.3-consolidation.md`.
The 27 December consolidation imports the AMC-001 hardening checklist,
AMC-002 correctness-first hybrid proposal, and Stage 05 cumulative-uncertainty
v0.2 proposal as documentation-only records. The first two research directions
remain proposed; trusted owner authorization and enforced aggregate worker-tree
containment still block execution. No queue, model, weights, or final holdout
was changed. Only separately reviewed portal CSS and Math spacing candidate
changes may be carried forward; the December 24 holiday art, research archive,
and PDF are preserved. See
`docs/research/2026-12-27-consolidation-sprint.md` for exact source identities,
tests, pending tasks, and remaining limits.
The 29 December public portal v0.4 review corrects Math's invalid width
constraint and responsive gutter mismatch, aligns the homepage research card
without oversizing its infographic, standardizes the ten static and React Lab
quick-jumps, and confirms Learn preferences plus nonempty Evidence headings.
The site-only regression suite, 2,328-pair theme/browser run, release routing,
and eight-route offline shell passed. No model or evidence behavior changed,
and the update has not been published. Physical iPhone/Safari and VoiceOver
remain unverified. See
`docs/research/2026-12-29-public-research-portal-assimilation.md`.
The bounded 29 December localization audit preserves the seven existing locales
and US default, translates the interactive summaries, controls, route navigation,
and eight shared research glossary entries, and labels English-only records and
static/no-JavaScript limits. Its browser matrix passed 112 locale/route/viewport
states and 16 no-JavaScript route/viewport states with no overflow or model
requests. The English Math guide, source research records, Support details, Lab
controls, and Legal wording remain explicitly scoped as English-only. No model
behavior changed and this review was not published. See
`docs/research/2026-12-29-public-research-portal-assimilation.md`.
The 30 December owner-approved AMC-001 R3 seed-55 exploratory trial ran once on
the frozen 16-example synthetic training fixture. The strict bare-integer-plus-
EOS score was 0/16 at all six checks; the separate separator-inclusive
training-format diagnostic reached 16/16 at update 100. This is a failed strict
overfit gate, not transfer, generalization, abstention, or released-model
evidence. It completed 500 updates and attempted 96 generations; elapsed time
was 24.475791984 seconds and maximum sampled worker-group RSS was 349,818,880
bytes. An RSS sample was unavailable at exit, and no independently enforced
2 GiB aggregate cap existed. Do not describe resource containment as verified.
The research record is
`docs/research/2026-12-30-amc-001-r3-seed55.md`.
The local public-portal review adds this result and the owner-supplied
December 30 infographic to Home, Research, Evidence, and Math. The summary is
localized in all seven existing locales; detailed measurements remain marked
English. Site-only tests passed, including 112 locale/route/viewport states and
16 no-JavaScript states. This review remains unpublished; physical-device,
energy, generalization, and abstention evidence remain unmeasured.
The 29 December dependency remediation updates the shared Vite toolchain to
7.3.8 and patches transitive `postcss-selector-parser` 6.1.6 and `semver`
6.3.2. The pre-fix package audit reported one critical and two moderate
advisories; the post-fix audit reports zero. Site-only and mockup checks passed
without running root/model workflows or changing frozen artifacts. See
`docs/engineering/2026-12-29-dependency-vulnerability-remediation.md` for
advisories, exact test commands, hashes, and build identity.

## Scope and classification

Archon is local-first, human-governed agentic software in development; Archon
LLM is its probabilistic language-and-reasoning component, and Anchor is the
deterministic computational foundation. This is the intended architecture, not
a claim that a complete agent is implemented. See
`docs/archon-positioning-2026-12-05.md` for the owner-approved description and
component status. The checked-in inference checkpoint is a 94,528-parameter
pipeline pilot. The proposed 2,013,399,040-parameter architecture is not
approved or trained. The HUD remains a visual prototype with no connected model
runtime.
The workspace homepage and Device Lab have user-triggered browser-local BPE
inference using verified public F32 and experimental row-wise INT8-stored
bundles. The INT8-stored weights are dequantized for floating-point compute.
The public Python-backed `/api/archon/demo` route returned
`503 INFERENCE_UNAVAILABLE` on 10 December 2026 because its configured local
Python process did not start; the root cause is not yet established. The
browser-local path does not depend on that endpoint and has no remote fallback.
Do not conflate workspace browser inference with public production behavior.
See `docs/research/december-10-consolidation-and-site-repair.md`. The 12 December
website audit corrected navigation, responsive layout, contrast, and Bigfoot
social metadata. On 13 December, public `build-info.json` reported
`1331101d8477`; the canonical Bigfoot Open Graph/Twitter image and its HTTP 200
asset response were verified. On 14 December, GitHub `main` was verified at
`8e0a28a`; the remote `site/december-12-audit` branch was at `8cafb59`. On
15 December, GitHub `main` and `site/december-12-audit` were synchronized with
the workspace, and all local workspace branches were pushed. The latest
Ablation Engine v0.1 and website changes are on GitHub but have not been
published. Production still reports `1331101d8477`; no later publication was
performed. See
`docs/research/2026-12-12-website-visual-audit.md` and
`docs/research/2026-12-13-archon-research-checkpoint.md`.
The 15 December consolidation and D001 measurement-protocol changes are
workspace-only and have not been pushed or published. No training or physical
device measurement was run for them. See
`docs/research/2026-12-15-consolidation-and-measurement-checkpoint.md`.
The optional mixed WebGPU forward-path experiment is a separate opt-in workspace
prototype: WGSL handles verified model matrix projections and compares each
against the existing CPU implementation; other transformer operations remain
CPU-only, and the default runtime is unchanged. It does not implement ragged
WebGPU, native INT8 arithmetic, energy measurement, or physical iPhone telemetry.
See `docs/research/2026-12-15-webgpu-forward-path-prototype.md` for device-run
results and limitations.
The direct UTF-8 eleven-seed report is frozen-validation evidence only
(395/528 exact answers, 132/264 complete pairs, and two numeric unknown-value
outputs); it is not a held-out retest or generalization claim. Seed 55's
start/selected checkpoint and selection-record hashes exactly match its
historical artifacts, but no fresh held-out score was collected. The ragged
tensor results are from a specification-driven JavaScript CPU reconstruction,
not original source, WASM SIMD, real WebGPU, full model inference, or physical
iPhone measurements. Hybrid runs for 77, 88, 99, 101, and 111 remain proposed
and were not launched.
The standard-library-only Ablation Engine v0.1 records five unproven hypotheses
and keeps ABL-0001 in draft. Its model, dataset, seeds, runtime, budgets, and
outputs are unselected; it does not invoke inference or training. Synthetic
tests do not alter the frozen eleven-seed report (SHA-256
`0337fd9f0bd1cb213639fa9edcd6feca9e2e46314945fa910fe333a0afde7dd4`), inspect
held-out records, or unlock the 55-checkpoint queue. A local event hash chain
is not tamper-proof, and the engine does not authenticate a human authorizer.
See `docs/research/2026-12-14-ablation-engine-v0.1.md`.
The 16 December fixed 100-prompt host comparison reproduced 77/100 complete
F32/INT8-stored output agreement but scored 0/100 against the independent fixture
answers for both variants and the block-only intervention. These are diagnostic
synthetic prompts, not untouched final-test data. Synthetic gate canaries exercised
UNLOCK, ITERATE, STOP, and STOP precedence; they do not authorize execution.
ABL-0001 remains a draft, H001–H005 remain untested, held-out access and training
did not occur, and the 55-checkpoint queue remains locked. See
`docs/research/2026-12-16-benchmark-and-ablation-canary-checkpoint.md`.
The correctness pass reproduced those 0/100 scores and added byte/BPE-ID,
per-step top-logit, raw-completion, and scoring traces for ten failures in
`docs/research/artifacts/2026-12-16-ten-case-correctness-trace.json`. The host
scorer compares full normalized completions; it does not extract answers, and
this host path invokes neither MathCore nor ProofGate. The Seed 7331 BPE pilot
uses the same tokenizer framing for training and inference but was trained for
only 80 next-token steps on a small prose corpus, not instruction-tuned. Its
failure cause is not isolated.
All Archon changes now require a dated show-your-work record using existing
Evidence/Labs/Math patterns, including equations, units, references, expected
versus measured results, limits, build identity, and external hashes. The
December 16 record applies this retrospectively to answer accuracy, rollback,
synthetic canaries, and WebGPU availability; future method claims require
matched controls, acceptance tests, and provenance. See
`docs/research/2026-12-16-show-your-work-standard.md`.
The PWA rollback timeout was caused by the test driver sending pointer input to
a non-activated browser target; after target activation and immediate scrolling,
the full suite passed and the runtime patch returned to the unchanged
16-token baseline. Headless Chrome 159 had no WebGPU adapter, so no WGSL pipeline
compiled and no GPU dispatch or GPU inference was verified. See
`docs/research/2026-12-16-correctness-and-consolidation-checkpoint.md`.
The D001 page is a manual JSON evidence recorder only; no iPhone measurements
or energy values are present. Treat missing or zero metric denominators as N/A.
USB input energy is not internal battery consumption, and surface temperature
is not processor temperature.
The isolated Day 27 follow-up adds opaque per-intent IDs, canonical UTF-8
request digests, and metadata-only proposal receipts in browser IndexedDB. It
does not import or commit through Anchor, create a ProofGate result, or
authenticate an owner. Digests are not confidentiality; sensitive prompts
remain out of scope. Maturity stays `HYPOTHESIZED` /
`BOUNDED_PROTOTYPE`, `SOFTWARE_MODEL_ONLY`, physical validation false, and
replication required. See `docs/archon-day27-mobile-bridge.md`.
The workspace Device Lab now includes Dynamic Patching V0.1: strict data-only
patch schemas, local human review, an append-only bounded IndexedDB event
journal, an independent existing G4LO geometry fixture, and a per-run BPE
generation cap that can only decrease. This is not learned adaptation,
authenticated owner approval, ProofGate, Anchor's state Ledger, or a weight
delta. No remote install or automatic activation exists. See
`docs/dynamic-patching-v0.1.md`; keep its browser tests separate from physical
iPhone acceptance, which remains outstanding.
The Device Lab also has Backpropagation Lab V0.1 with deterministic software
Stages 01–07: scalar calculus; coupled two-weight regimes and masks; a proposed
six-coordinate governance mapping; immutable analytical F32 patch artifacts;
toy proof, explicit approval, in-memory activation, recovery and hash rollback;
signed INT8 storage experiments using dequantized F32 arithmetic; and
resource-constrained comparison. It does not train or modify Archon weights.
The proposed x/y/t/d/a/e mapping does not redefine canonical G4LO S. The toy
patch ledger is not production ProofGate or Anchor's persistent state Ledger.
No physical time, energy, memory, battery, heat, thermal, Safari, offline, or
VoiceOver result is claimed; physical iPhone acceptance remains pending. See
`docs/research/archon-backpropagation-stages-01-07-v0.1.md`.
The 8 December One Triangle phone slice combines deterministic geometry and
adversarial software mocks with an opt-in comparison using the existing public
BPE F32 and experimental INT8-stored bundles in the shared browser worker. The
INT8-stored weights are dequantized for floating-point compute. The worker must
already have explicitly loaded and verified the model pair; the slice does not
download weights. Candidate output is checked independently against the fixed
triangle math, while output agreement and correctness remain separate. Its
Watch, Anchor binding, MathCore, ProofGate, authorization, and event ledger are
prototype substitutes; no direct G4LO or Anchor integration is claimed. Model
evidence stays in page memory until explicit JSON export; it omits raw prompts
and model output. Human approval labels evidence only and does not commit state.
Physical Safari, cold-launch, VoiceOver, battery, thermal, and iPhone timing
evidence remain pending. See
`docs/research/archon-g4lo-offline-phone-slice-01-2026-12-08.md`.
Independent clean-environment reproduction without the owner's account or a
proprietary AI service is mandatory; export pinned build/model identity, runtime,
seed, fixtures, tolerances, repeated trials, and failures. Third-party
replication remains pending.
The public BPE files are CC0, data-only downloads with pinned hashes and are not
automatically cached. The 4 December production audit at
`76fbdddbef74` is historical. On 7 December, production was found behind the
workspace: `/math/` returned the homepage and the manifest MIME was incorrect.
The workspace release server now returns the static math guide, JSON build
  identity, correct manifest MIME, and the pinned binary downloads. Chromium
  workspace checks cover offline relaunch, storage, corrupted-file rejection, and
  a simulated hidden-page stop. The 13 December production identity is
  `1331101d8477`; the later research checkpoint and D001 recorder edits are not
  in that build. Safari compatibility and all physical-phone checks remain open.
  The private seed-11 evidence bundle remains
outside served assets and is only accepted as a user-selected file; the page
has no owner identity binding.

Current documented intent includes local development, reproducibility, testing,
and a public website plus workspace preview for the public BPE and direct UTF-8
pilots. The website's public BPE smoke-test handler is bounded; there is no
general hosted model-inference service. No model deployment context,
geographic scope, or intended downstream use has been approved. Candidate legal review topics
include EU AI Act Articles 5, 6, 9–15, 50, 53, 72–73 and Annexes III, IV, and XI;
GDPR Articles 17 and 25; NIST AI RMF; and ISO/IEC 42001. Applicability,
classification, and Article 5 screening have not been assessed. Do not label
the project minimal-risk, high-risk, or GPAI without a documented use-case
review by qualified counsel.

## Status key

- **Implemented:** supported by current code or checked-in evidence.
- **Partial:** some controls exist, but the control is incomplete or limited to
  the prototype.
- **Open:** no approved control, owner, or evidence is in place.
- **Not applicable now:** the triggering production capability does not exist;
  reassess before adding it.

## Governance crosswalk

### 1. Governance and scope classification — Partial

- The model card, pretraining-readiness plan, and this document define the
  current prototype boundary and known exclusions.
- Intended deployment contexts and jurisdictional scope are not approved.
- The requested EU AI Act classifications and prohibited-practice screening
  remain open; this document makes no legal classification.

### 2. Continuous risk management — Partial

- Existing controls include strict proposal-schema validation, fail-closed
  handling of unresolved Anchor semantics, resource-admission checks, and
  human authorization before a state transition.
- There is no approved FMEA scoring scale, owner-assigned risk register, or
  general pre-action risk score. Resource admission is not a safety score.
- See `threat_model.md` for the current prototype hazards and trust boundaries.
  Reassess risks when the intended use or deployment changes.

### 3. Data governance and privacy — Partial

- The pilot corpus consists of 63 project-authored passages; its declared
  release and provenance are documented in `archon/data/README.md` and
  `docs/model-card.md`. No broader training corpus is approved.
- A separate synthetic paired-count dataset is frozen in `evals/evidence/`
  under MIT. Its six-seed results are in
  `docs/evidence-pilot-evaluation.md`; this dataset does not include user or
  manual-corpus material.
- The December 1 public handoff includes an explicit-split manual-corpus
  configuration and paired-entry scoring. The owner confirmed public
  redistribution rights and authorized CC0 release of the 49-record source and
  derived pilot artifacts on 3 December 2026. The public release archive is
  linked from `docs/i-chin-ching-corpus-pilot.md`; the original run directory
  remains ignored workspace storage. This records the owner's statement, not an
  independent legal review. Keep future source data private until its rights
  and release are separately approved.
  Automated verification continues to use project-authored synthetic records;
  never report those fixture scores as manual-corpus results.
- No retrieval/vector store or external inference service is configured in the
  Archon inference path.
- GDPR Articles 17 and 25 are candidate review topics, not completed rights,
  erasure, or privacy-by-design assessments.
- The inference library returns audit records that can contain model output;
  it does not persist them. The public BPE Benchmark Lab keeps run records in
  page memory by default. A separate user opt-in can persist append-only
  benchmark records in this browser's IndexedDB (maximum 200 records / 2 MiB),
  including prompts, raw output, and manual device observations. A user can
  explicitly load or delete that local history. It is not encrypted,
  account-bound, or uploaded by Archon. JSON export is also user-triggered and
  may contain the same information plus browser/runtime identifiers and model
  settings. Do not log prompts or raw model output. Do not collect hidden
  reasoning traces.
- Before expanding this local prototype's data collection or persistence,
  define purpose, lawful basis, minimization, access, retention, deletion/
  erasure, and incident controls. The browser history is opt-in, size-bounded,
  and deletable but has no encryption, identity binding, or automatic expiry.
  GDPR applicability and obligations require a use-case-specific review.

### 4. Technical documentation and architecture — Partial

- `docs/model-card.md`, `docs/archon-inference.md`,
  `docs/archon-v0-pretraining-plan.md`, and checkpoint manifests document the
  current architecture, training process, dependencies, hardware, and limits.
- `docs/archon-2b-parameter-ledger.md` derives the candidate's exact count from
  its configuration and module graph; update it with any shape or weight-tying
  change.
- `docs/utf8-byte-direction.md` records the direct-byte direction and device
  priority. A separate supervised direct UTF-8 evidence experiment is
  now trained and measured on its frozen synthetic count-extraction task;
  the original seeds 11/22/33 scored 5/10, 2/10, and 3/10 complete pairs; the
  same-protocol follow-up seeds 44/55/66 scored 4/10, 7/10, and 4/10. None met
  the 9/10 target, and seed 44 invented a count on one missing-value prompt.
  The cause remains unknown. The BPE checkpoint remains unchanged, and neither
  pilot is a general-purpose release.
- `docs/archon-first-device-validation.md` records the owner's iPhone 14 Plus
  target and the staged evidence required before claiming an on-device build.
- The small pilot is not a base-model release. The 2B candidate remains
  unapproved; no full-scale run or production checkpoint exists.
- Refresh the relevant evidence when architecture, weights, tokenizer,
  training data, runtime, or compute assumptions change.

### 5. Audit logging and traceability — Partial

- The inference library returns structured records with request/model digests,
  model output, resource context, and admission results for replay. The record
  is not written to a durable audit store by this library.
- Anchor's state ledger and inference audit records serve different purposes;
  neither is a claim of a tamper-proof operational logging service.
- Never log hidden chain-of-thought. Do not log prompts or raw model output.
  Any future audit store needs documented access, integrity, retention, export,
  and deletion controls before it is enabled.

### 6. Transparency and machine identification — Partial

- The HUD remains a visual prototype without a connected model runtime. The
  workspace website includes a user-triggered browser-local demo and a separate
  manual comparison using F32 reference and experimental row-wise INT8
  Safetensors copies of the same 94,528-parameter pilot. The
  download files are public CC0, data-only, pinned by SHA-256, and excluded
  from automatic service-worker caching. The private direct UTF-8 evidence
  checkpoint (seed 11) remains a user-selected local file, with a 96-token
  context and an 8-byte output cap; it is not served or included in the build.
- The original public BPE quantization comparison used 20 fixed
  project-authored prompts on host PyTorch CPU: 19 raw completions matched and
  one changed. The expanded 100-prompt suite compares five synthetic prompt
  families on the same host CPU; 23 raw completions changed and 77 matched.
  Browser runtime tests match PyTorch on the 3–4–5 and changed 0.000001
  prompts. These are output-agreement counts, not quality results. The direct
  UTF-8 evidence pilot scored 5/10, 2/10, and 3/10 on seeds 11, 22, and 33,
  below its 9/10 target. Neither pilot is a general-purpose model.
- The built web shell caches first-party app assets and a small public model
  manifest, but not the `.safetensors` downloads. A visitor may explicitly save
  verified public F32/INT8 files in site-local IndexedDB; the page verifies
  them again before loading them after relaunch. Browser storage may be cleared,
  so the UI recommends a Files backup. The manual local model worker has no
  inference network call, telemetry, or remote fallback. Prior
  headless-Chromium evidence matched the private seed-11 forward pass to
  PyTorch on 20 frozen synthetic cases and completed one offline reload/run.
- The website declares a standalone web app, supplies iPhone Home Screen
  instructions, and separates app-shell readiness from model-file readiness.
  The 4 December production audit at `76fbdddbef74` is historical. The 7
  December workspace build was tested in headless Chromium 155 at 390 × 844:
  its model downloads matched the pinned 384,120-byte F32 and 108,472-byte INT8
  files and hashes; an offline tab loaded explicitly saved files, deliberately
  corrupted weights failed SHA-256, and valid files recovered after reselection.
  A simulated hidden-page event called `Worker.terminate()` and did not
  auto-resume. The browser denied `navigator.storage.persist()` in this run, but
  the IndexedDB files remained available in the tested profile. The service
  worker now precaches only the reader shell and caches lab chunks as they are
  requested. On 10 December, the public Python-backed inference route returned
  `503 INFERENCE_UNAVAILABLE`; its startup root cause remains unconfirmed. The
  workspace homepage uses the browser-local model path. The 13 December public
  build identity is `1331101d8477`; the later research checkpoint and D001
  recorder edits are not in that build. Physical Safari install, VoiceOver, OS
  suspension, thermal behavior, energy/token, battery, and storage eviction
  remain unverified.
- Watermarking or C2PA provenance is not implemented; evaluate applicability
  before making a product claim.

### 7. Human oversight and interruption — Partial

- Anchor requires a trusted human authorization for a state transition and
  rechecks state and authorization at commit. No production authorizer or
  commit endpoint is configured.
- The model adapter does not create approvals or call external tools. The HUD
  has no connected runtime.
- There is no autonomous loop or supervisor kill switch today. Before adding
  unattended or recursive tool use, implement blocking approval for
  state-changing actions and a tested interrupt/rollback path.

### 8. Accuracy, robustness, and adversarial defense — Partial

- The test suite covers deterministic core behavior, proposal validation,
  resource gates, training reproducibility, a pinned inference golden, and
  frozen evidence-data/request-boundary checks.
- The golden is a reproducibility check for a tiny pilot, not a language-quality
  benchmark. No safety, truthfulness, instruction-following, or domain-quality
  evaluation has been completed. The direct UTF-8 evidence scores are narrowly
  limited to the stated synthetic count-extraction task.
- A dedicated prompt-injection, data-poisoning, and adversarial benchmark
  harness is open. Do not claim red-team coverage from the current unit tests.

### 9. Post-market monitoring and incident response — Not applicable now

- A public static website deployment exists, but there is no public inference
  service or operational model telemetry for Archon. Post-market monitoring and
  incident reporting procedures for an inference product are not in place.
- Reassess before any release. The source brief's suggested 24–72-hour response
  window is not adopted as a legal deadline; establish any internal target only
  after legal and operational review.
- The AI Act crosswalk distinguishes Article 72 post-market monitoring from
  Article 73 serious-incident reporting. Applicability, timelines, and
  reporting duties must be verified for the eventual system and role.

### 10. Conformity assessment and versioned attestation — Open

- No conformity assessment, certification, CE marking, or signed compliance
  attestation has been performed.
- NIST AI RMF and ISO/IEC 42001 are reference frameworks here, not evidence of
  certification or regulatory compliance.
- Material changes require a reviewed update to this document and its linked
  evidence. The template below is intentionally unsigned.

## December 29 Stage 05 synthetic implementation

The isolated Stage 05 reference tests complete toy-state serialization/replay,
exact snapshot restoration, causal-descendant invalidation, cumulative
uncertainty, standard diagonal EWC, and a four-arm synthetic comparison. The
focused implementation suite passed 19 tests; the previous reference branch's
14 synthetic tests also passed separately. No Archon optimizer step, inference,
held-out read, training, export, or physical measurement occurred. The
in-process authority is not trusted owner authentication, and rollback is not
durable crash recovery. See
`docs/research/2026-12-29-stage-05-ewc-rollback-implementation.md`.

## Current hazard register

| Hazard | Current control/evidence | Remaining work |
| --- | --- | --- |
| Pilot output is mistaken for reliable advice | Model card limits intended use; pilot is not a general-purpose release | Add evaluated capability boundaries before any user-facing release |
| Malformed or adversarial model output crosses into Anchor | Strict schema parsing; invalid output is rejected | Add a dedicated adversarial benchmark |
| Unresolved math semantics produce an unauthorized state change | Anchor fails closed; trusted human authorization is required; no production authorizer is configured | Resolve semantics and review policies before enabling commits |
| Stale or invalid resource readings admit optional work | Resource gate checks units, freshness, uncertainty, and required gates | Connect only a reviewed telemetry source; test deployment-specific thresholds |
| Prompt or model output is exposed through browser history | Benchmark history is memory-only by default; persistent history requires opt-in, is capped at 200 records / 2 MiB, is local-only, and has an explicit delete action | Review browser-profile access, retention, and disclosure before recommending storage of sensitive prompts or notes |
| Local patch data is mistaken for trusted code or authenticated policy | V0.1 accepts only bounded JSON schemas, checks digests/base compatibility, requires separate approval and activation, and can only lower the BPE token cap; the event journal is local and unencrypted | Keep patch UI labelled as a software prototype; do not treat hashes or browser approval as author identity, ProofGate, or Anchor authority |
| New training data has unclear rights or provenance | Owner confirmed rights for the 49-record CC0 release; provenance and license are recorded with it | Block future ingestion or release until source-level rights, provenance, filtering, and manifest are reviewed |

This is a qualitative register. Likelihood/severity scores are intentionally not
invented before a deployment context and scoring method are approved.

## Material-change review

Revisit this document, `threat_model.md`, the model card, and relevant tests when
any of the following changes:

- model weights, architecture, tokenizer, objective, or training corpus;
- system prompts, tool schemas, external services, or inference routing;
- Anchor policies, math semantics, resource thresholds, authorization, or
  persistence;
- collection, storage, logging, retention, export, or deletion of user data;
- intended use, user population, deployment geography, or release status.

## Unsigned release-attestation template

Do not present this template as an attestation until a release review has been
completed and maintainers have signed it.

```text
Status: NOT SIGNED
Release identifier:
Model/checkpoint digest:
Tokenizer and configuration digest:
Training-data manifest and rights review:
Prompt and tool-schema versions:
Intended purpose and deployment regions:
Risk review and open issues:
Tests and evaluations run:
Documentation reviewed:
Maintainer approvers:
Signature method and timestamp:
```

## References

See `docs/works-cited.md` for the MLA 9 bibliography. Regulatory mappings are
candidate references for future review; exact applicability and current
obligations must be confirmed by qualified counsel.
