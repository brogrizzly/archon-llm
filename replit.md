# Archon

Archon is local-first, human-governed agentic software in development;
Archon LLM is its probabilistic language-and-reasoning component, and Anchor is
the deterministic computational foundation. The 5 December 2026 positioning and
prototype boundaries are recorded in `docs/archon-positioning-2026-12-05.md`.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- The **Project** Run button is website-only: site typecheck, site regression tests,
  then the serialized portal build. It does not run root suites or model activity.
- `pnpm --filter @workspace/archon-site run test` — static website regression tests
- `pnpm --filter @workspace/archon-site run typecheck` — website typecheck
- `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build:portal` — workspace preview build
- `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build:portal:release` — production site bundle only; does not publish
- `pnpm run test` — full workspace suite; may exercise generic synthetic model
  fixtures. Run only after explicit scope approval.
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — root tests + typecheck + workspace builds; not the Project
  workflow and not a website-only validation command.
- The **Model evaluation** and **Training** workflows currently run deterministic
  blocked preflights only; they never access a model or dataset.
- **Full workspace tests (may run synthetic model code)** and **Full workspace
  build (tests and model export)** remain separately named manual workflows and
  are not called by the Project button.
- The **Deployment preflight** does not publish. **Release build (no publish)**
  builds the production site bundle only. Publishing requires the separate,
  human-confirmed Replit Publish action.
- `pnpm --filter @workspace/archon-site run test:pwa` — run the active website preview's headless browser checks
- `pnpm --filter @workspace/archon-site run test:webgpu-browser` — run the optional WebGPU forward-path test in headless Chromium (requires the site preview)
- `pnpm --filter @workspace/archon-site run package:offline` — package the offline exercise after a website build
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- `python -m archon.validate_candidate` — validate the proposed 2B model count
- `python -m unittest discover -s archon/tests -v` — test the pilot pipeline
- `python -m archon.train --run-dir archon/runs/pilot` — run the CPU pilot
- In this Replit workspace, use `./.pythonlibs/bin/python` instead of `python`
  for those commands.
- `./.pythonlibs/bin/python -m evals.ablation validate` — validate the
  research-only ablation registry and frozen baseline hash
- `./.pythonlibs/bin/python -m unittest archon.tests.test_ablation_engine -v`
  — run its synthetic contract tests

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Python 3.13 for the independent Archon training pilot; PyTorch is pinned in
  `archon/requirements.txt`
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `README.md` — project overview and current status
- `anchor/` — Anchor mathematics source of truth and future implementation
- `archon/` — model specification and future implementation
- `docs/` — project brief, math worksheet, and model card
- `docs/four-arm-byte-research-protocol.md` — planned BPE/direct-byte study;
  physical iPhone acceptance is a prerequisite to implementation
- `docs/archon-industry-applications-2026-12-06.md` — dated strategy hypotheses;
  not a ten-feature implementation backlog
- `docs/research/archon-g4lo-offline-phone-slice-01-2026-12-08.md` — One Triangle
  slice scope, interface audit, Stage A/B software tests, and pending iPhone gate
- `docs/research/2026-12-12-website-visual-audit.md` — dated website audit,
  measured browser/accessibility results, exact social artwork, and its
  production verification history
- `docs/research/2026-12-13-archon-research-checkpoint.md` — current direct-byte
  validation scope, Seed 55 matching hashes, CPU reference limits, proposed
  matched runs, and D001 evidence protocol
- `docs/research/2026-12-14-ablation-engine-v0.1.md` — five unproven hypotheses,
  the draft ABL-0001 protocol, gates, and evidence limits
- `docs/research/2026-12-15-consolidation-and-measurement-checkpoint.md` — reuse
  audit, user-run D001 protocol, matched training plan, and current evidence limits
- `docs/research/2026-12-15-webgpu-forward-path-prototype.md` — actual BPE
  projection equations, opt-in mixed WGSL implementation, parity and device-run
  evidence, and explicit memory/performance limits
- `docs/research/2026-12-16-benchmark-and-ablation-canary-checkpoint.md` — fixed
  prompt F32/INT8 diagnostic drift, synthetic gate-canary outcomes, preserved
  artifact hashes, and remaining measurement limits
- `docs/research/2026-12-16-correctness-and-consolidation-checkpoint.md` — the
  reproduced 0/100 answer result, ten traced failures, offline rollback test
  diagnosis, and actual WebGPU adapter status
- `docs/research/2026-12-19-archon-micro-correctness-tuning-v0.1.md` — proposed
  correctness-first curriculum, matched controls, model-size ladder, and
  unrun milestone targets; no training authorization
- `docs/research/2026-12-19-research-and-testing.md` — December 19 Quantum
  Needle scope, isolated AMC-001 and hybrid proposals, original manifest, and
  frozen synthetic split references
- `docs/research/2026-12-21-mobile-header-branding.md` — responsive A-square and
  MSC Bigfoot header correction, browser measurements, and verification limits
- `docs/research/2026-12-21-accessibility-design-system-v0.2.1.md` — shared theme,
  navigation, contrast checks, generated footer identity, and release blockers
- `docs/research/2026-12-22-battery-is-truth-efficiency-standard.md` — proposed
  joules-per-correct-answer method, hypothetical examples, build identity, and
  verification limits
- `docs/research/2026-12-24-archon-efficiency-lab-v0.1.md` — browser-local
  F32/INT8-stored comparison protocol, offline PWA run, exact outcomes, artifact
  hashes, test commands, and physical-measurement limits
- `docs/research/2026-12-24-public-portal-consolidation-review.md` — local-only
  portal audit, route issue dispositions, exact browser/PWA checks, preserved
  model/evidence hashes, screenshots, and remaining physical-device limits
- `docs/research/2026-12-24-public-portal-v0.3-consolidation.md` — local review
  checkpoint for prerequisites #72/#76, the readability pass, archived
  December presentation, Founder’s Collection, exact hashes, screenshots,
  verification, and release limits; the owner confirmed authorship and release
  approval for the embedded presentation artwork
- `docs/research/2026-12-29-public-research-portal-assimilation.md` — December 29
  research and homepage infographic record, v0.4 visual consolidation, and
  bounded seven-locale localization audit with route/viewport checks, explicit
  English-only boundaries, and publication limits
- `docs/research/2026-12-30-amc-001-r3-seed55.md` and
  `docs/research/2026-12-30-r3-public-portal-update.md` — the single owner-approved
  seed-55 R3 synthetic-fixture trial, its failed strict gate and diagnosed
  separator mismatch, plus the localized public-portal record and infographic
- `docs/research/2026-12-25-amc-001-hardening-sprint-checklist.md` and
  `docs/research/2026-12-25-amc-002-correctness-first-hybrid-byte-learning-v0.2.md`
  — execution safeguards and a proposed correctness-first hybrid research path;
  neither authorizes training
- `docs/research/2026-12-27-stage05-cumulative-uncertainty-v0.2-proposal.md`
  — unimplemented synthetic uncertainty/event proposal and its external hash manifest
- `archon/stage05_ewc_rollback.py` and
  `docs/research/2026-12-29-stage-05-ewc-rollback-implementation.md`
  — isolated synthetic complete-state replay, snapshot rollback, uncertainty,
  and EWC reference; not trusted authorization, durable recovery, or model training
- `docs/research/2026-12-27-consolidation-sprint.md` — reconciled branch,
  research, task and PR status plus exact verification results
- `archon/micro_training_runner.py` — fail-closed CPU AMC-001 candidate runner;
  default registration remains draft and the public model is unchanged
- `docs/engineering/2026-12-19-research-and-testing-implementation.md` — dated
  implementation evidence, exact verification, limitations, STAR, risk, 5 Whys,
  and async standup
- `docs/research/2026-12-16-show-your-work-standard.md` — the project-wide
  evidence requirement and retrospective records for model accuracy, rollback,
  synthetic gates, and WebGPU availability
- `AGENTS.md` — contributor governance, current evidence, and open controls
- `threat_model.md` — prototype assets, trust boundaries, and threat categories
- `ROADMAP.md` — staged specification and implementation work

## Architecture decisions

- The mathematical definition and the model implementation must remain distinct and traceable.
- Unspecified equations, architecture, data, and evaluation details must be marked as open rather than filled in by assumption.
- Treat `B=(E,M,T,S,H)` as proposed resource-budget doctrine: keep the quantities separate, mark missing values unknown, and never invent battery, energy, or thermal measurements.
- Treat industry applications and proposed benefits as hypotheses until the seven-round evidence process supports specific claims.
- Keep Archon curiosity-driven open-source research, not a commercial venture. Product or investor language is optional future opportunity only; prioritize learning, original mathematics, accessibility, ordinary hardware, transparent evidence, and enjoyment.
- `AGENTS.md` is an operating record, not a legal or conformity attestation. Read it before changing model, data, inference, audit, or deployment behavior.

## Product

The project includes a small runnable BPE training pilot and a separate
54,096-parameter direct UTF-8 supervised evidence pilot. The evidence pilot
was measured across three CPU seeds on ten frozen synthetic pairs; it did not
meet its first-pass accuracy target. Its validation-selected checkpoint is
available only in the unpublished workspace preview. The BPE checkpoint
remains unchanged. Neither is a general-purpose model. Read
[`docs/utf8-byte-direction.md`](docs/utf8-byte-direction.md) and the
[first-device validation plan](docs/archon-first-device-validation.md) before
changing the representation or device-testing claims. No full-scale model,
general-purpose weights, or release checkpoint exists.

The public website has a manual browser-local comparison between data-only F32
and experimental row-wise INT8 exports of the public BPE pilot. Its Benchmark
Lab runs only after a user action, uses one worker job at a time, and offers
bounded quick, comparison, validation, 20/50/100-run endurance, and device-stress
inference. Recovery checks and physical-device observations are manual. Results
include browser timing, token counts, file sizes, and memory or resource-timing
fields only where the browser exposes them. A session export is user-triggered
and can contain prompts and raw outputs. Saving new records to local IndexedDB
is a separate opt-in (200 records / 2 MiB maximum), with explicit load and delete
actions; it is unencrypted, not account-bound, and is not uploaded. The
100-prompt host comparison is synthetic output-agreement evidence, not a
correctness score. Create the downloadable `.safetensors` files explicitly with
`./.pythonlibs/bin/python -m archon.export_public_bpe_bundles`; they are ignored
by Git and excluded from the service-worker cache. A user may save verified
public files to IndexedDB for a later offline shell relaunch; the browser can
evict them, so retain a Files backup. The website has a bounded public smoke-test
handler, not a general hosted inference service. On 10 December, public
`POST /api/archon/demo` returned `503 INFERENCE_UNAVAILABLE` because its
configured local Python process could not start; the root cause is unconfirmed.
The workspace homepage now runs the actual public BPE pilot in a browser worker
after the visitor presses Generate, with no canned output or remote fallback.
It uses pinned public F32/INT8-stored bundles and dequantizes INT8 weights for
floating-point compute. The 4 December production verification is historical,
not the current release identity. At the start of the 7 December stabilization
work, production served an older build and `/math/` returned the homepage; the
manifest MIME was also incorrect. The workspace release server now serves the
standalone math guide, JSON build-info, `application/manifest+json`, and exact
pinned binary downloads. On 13 December, public `build-info.json` reported
`1331101d8477`; the canonical Bigfoot Open Graph/Twitter image pointed to the
expected asset, which returned HTTP 200. On 14 December, GitHub `main` was
verified at `8e0a28a`; the remote `site/december-12-audit` branch was at
`8cafb59`. On 15 December, GitHub `main` and `site/december-12-audit` were
synchronized with the workspace, and all local workspace branches were pushed.
The latest Ablation Engine v0.1 and infographic changes are on GitHub but have
not been published. The public production build identity remains
`1331101d8477`; no later publication was performed. iPhone Safari installation,
VoiceOver, and all physical-device acceptance remain unverified.
The 15 December consolidation and D001 recorder changes are workspace-only;
they add no training, physical results, deployment, or GitHub push.
The 16 December correctness pass starts from frozen commit
`ee492e23b1dc088225bcd1a85651fc1ea86bd415`. It reproduced 0/100 exact answers
for both public BPE variants and traced ten fixed failures; it did not use
held-out data or train. The evidence page includes the new downloadable traces
and manifest. Its PWA suite now passes offline rollback at the unchanged
16-token baseline. Headless Chrome 159 reported no WebGPU adapter, no compiled
WGSL pipelines, and no GPU dispatch; CPU fallback completion is not GPU
inference verification. This work remains workspace-only and unpublished.
All subsequent Archon changes must also carry a dated show-your-work record.
The new standard uses existing Evidence/Labs/Math and artifact conventions;
it does not add an engine, a dependency, or execution authority. The
December 16 public Evidence route now exposes expandable details and a
structured record for the correctness result, PWA rollback fix, synthetic
canaries, and WebGPU no-adapter run. Its external hash manifest omits its own
hash; current commit/build identity remains in `build-info.json`.
Read
[`docs/public-bpe-quantization-pilot.md`](docs/public-bpe-quantization-pilot.md)
for measured host/production results and limits. Do not claim physical-device
timing, battery life, thermal behavior, or energy savings.

The 15 December optional WebGPU forward-path experiment is separate from the
default CPU runtime. It uses WGSL for matrix projections only, with per-projection
CPU parity checks and bounded output-row weight uploads; normalization, attention,
activation, and token selection stay on CPU. The INT8-stored path decodes signed
bytes and row scales on demand into FP32 arithmetic, not native INT8. The worker
fetches pinned public weights only after a user clicks Run. Device runs, raw
agreement, fallback, and synthetic parity must be reported from actual browser
results; no iPhone, energy, 2B allocation, or training claim follows from this
prototype. Keep the main browser inference path and all historical evidence
unchanged.

The workspace preview is installable as a standalone web app. Its offline
service worker caches the app shell, not model weights. After setup, visitors
may explicitly load previously saved and re-verified public weights without
reselecting them. Safari Home Screen installation and physical-iPhone behavior
remain unverified.

The 12 December website audit is present in the workspace and its previous
homepage corrections are reflected in the public build. It corrects
consistent page navigation, sticky Device Lab section navigation and scroll
offsets, the full-width iPhone guide, journey deep links, CTA contrast, and
Bigfoot social-preview metadata without removing the research content. The
workspace audit measured the requested routes, no-JavaScript pages, mobile and
landscape layouts, keyboard access, contrast, actual browser-local generation,
and offline saved-weight relaunch. The December 13 production check verified the
canonical Bigfoot tags and social image response, but did not verify every
interactive flow on the public origin. See
`docs/research/2026-12-12-website-visual-audit.md`.

The unpublished workspace preview now includes an **Open local chat** dock in
the G4LO module. It uses the existing verified public BPE model worker, the
experimental row-wise INT8 weight bundle, and no remote fallback. The runtime
currently dequantizes weights for floating-point computation. Prompt/output
limits are 512 UTF-8 bytes / 64 context tokens / 16 generated tokens. Browser
speech is a separate opt-in that may be handled by the browser or its vendor;
native textarea paste and OS keyboard dictation are not disabled. Chat text is
page-memory-only; its explicit JSON export contains metadata, not prompt or
reply text. This is not Anchor's immutable state Ledger. Read
[`docs/archon-iphone-chat-dock.md`](docs/archon-iphone-chat-dock.md). Do not
claim production publication or physical-phone acceptance from browser tests.
The isolated Day 27 bridge stores only digest-bound proposal receipts in
IndexedDB; it is not an Anchor Ledger, does not authorize state changes, and
must not receive sensitive prompts. Read
[`docs/archon-day27-mobile-bridge.md`](docs/archon-day27-mobile-bridge.md).

The workspace Device Lab has a bounded Dynamic Patching V0.1 experiment:
local JSON knowledge data, the existing fixed G4LO geometry helper, and a BPE
generation cap that can only be lowered. It requires separate explicit review,
approval, and activation; its browser journal is not ProofGate, owner
authentication, or Anchor's state Ledger. It does not change weights or support
learned parameter deltas. Keep the immutable base and physical iPhone limits
clear. Read [`docs/dynamic-patching-v0.1.md`](docs/dynamic-patching-v0.1.md).

The Device Lab's December 8 One Triangle slice now also has an opt-in actual
local comparison using the shared public BPE F32 and experimental INT8-stored
worker after explicit verification. INT8 weights are dequantized for
floating-point compute. The experiment does not download weights, and candidate
outputs are independently checked against the triangle fixture. It does not
claim direct Anchor/G4LO integration or native INT8 arithmetic; evidence remains
in page memory until explicit JSON export. Physical Safari, offline cold launch,
VoiceOver, battery, thermal, and physical timing remain pending. Independent
clean-environment reproduction without the owner's account or proprietary AI
service is mandatory; third-party replication remains pending. Read
[`docs/research/archon-g4lo-offline-phone-slice-01-2026-12-08.md`](docs/research/archon-g4lo-offline-phone-slice-01-2026-12-08.md)
before changing this experiment.

The Device Lab also contains Backpropagation Lab V0.1: deterministic Stages
01–07 for scalar calculus, coupled two-weight methods, a proposed six-gate
mapping, analytic F32 patches, toy proof/approval/recovery/hash rollback,
quantization-aware storage, and resource-constrained comparisons. These fixtures
do not train or change Archon weights. The separate patch-list demo is
in-memory only; quantized calculations use dequantized F32 arithmetic. Energy,
peak memory, time, storage, heat, battery and temperature remain unknown unless
explicitly measured. Physical iPhone/Safari/VoiceOver acceptance is still
pending. Read
[`docs/research/archon-backpropagation-stages-01-07-v0.1.md`](docs/research/archon-backpropagation-stages-01-07-v0.1.md)
and the shorter
[`docs/backpropagation-lab-v0.1.md`](docs/backpropagation-lab-v0.1.md).
The 30 December owner-approved AMC-001 R3 seed-55 trial completed 500/500
updates on the frozen 16-example synthetic training fixture. Its strict
bare-integer-plus-EOS score stayed 0/16 at every scheduled check. A separate
diagnostic that included the training separator reached 16/16 by update 100;
that did not pass the strict gate. The run did not test generalization or
abstention. No independently enforced 2 GiB aggregate cap was available, and
the worker-group RSS sample was unavailable at exit. The trial left public
weights unchanged. The local portal review adds the exact outcomes and the
owner-supplied infographic to Home, Research, Evidence, and Math, with the
short summaries available in all seven existing locales. It is not published.
See `docs/research/2026-12-30-amc-001-r3-seed55.md` and
`docs/research/2026-12-30-r3-public-portal-update.md`.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
