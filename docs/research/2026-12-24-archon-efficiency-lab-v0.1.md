# Archon Efficiency Lab v0.1 — 24 December 2026

**Status:** bounded browser experiment implemented; latest run completed in the
workspace preview. Local review branch only. No remote push, merge, or
deployment.

## Question and scope

This opt-in experiment checks whether the existing public F32 and INT8-stored
BPE bundles produce identical raw completions on a small, fixed public
diagnostic subset, and records browser-local generation timing. It is not a
model-quality study, a broad performance benchmark, or an energy measurement.
The model remains the historical 94,528-parameter BPE pilot (2 layers, width
64, 4 heads, vocabulary 320; 80 prose next-token training steps, not
instruction-tuned).

The UI is in the existing Device Lab. It reuses the verified model bundles and
worker; it adds no model, inference service, download path, dependency, or
persistent run store. INT8-stored weights are dequantized for floating-point
compute; this is not native INT8 inference. The separate MathCore validation
path does not supply answers to model inference.

## Frozen protocol

- Fixture: `2026-12-16-int8-drift-audit-five-case-subset`, five public cases
  (`g4lo-01`, `short-count-02`, `multilingual-01`,
  `utf8-and-punctuation-01`, `variable-length-01`).
- Three measured paired trials per case: 15 planned outputs per model.
- Two symmetric opposite-order warm-up pairs are excluded from measured
  denominators. Measured model order alternates (8 F32-first, 7 INT8-first).
- Greedy argmax decoding, 16-token output cap, 120-second run limit, and one
  user-triggered job at a time. The seed is unsupported by this inference path
  and is recorded as null.
- Exact correctness requires the entire raw completion to equal the fixture's
  expected answer and the model to emit EOS. No trimming, answer extraction,
  case folding, or normalization is applied. Raw text agreement is a separate
  paired comparison and does not imply correctness.
- Errors, partial completions, cancellations, and unrun items remain in the
  planned denominator. Cancel and hidden-page tests use a synthetic held worker
  request; they test stop handling, not model inference.
- The worker requests no remote inference, automatically downloads no models,
  and stores no run results. Optional JSON export is an explicit action and
  contains metadata only, not prompts, expected answers, or raw outputs.

Definitions:

`exact_answer_rate = strict complete exact answers / 15 planned outputs`

`raw_text_agreement = byte-for-byte equal paired completions / 15 planned pairs`

`correct_complete_answers_per_second = strict complete exact answers / measured
generation seconds`; with zero correct answers, the reported 0.000 is not a
useful speed claim. Model loading/verification time is a separate UI measure;
this run's reported result table contains generation round-trip timing only.

Every `energyJoules` and correctness-per-joule field remains null. Runtime time
and stored file size are not energy proxies.

## Latest observed run

Run build `c93e9551090d`, headless Chrome `159.0.8154.58`, workspace preview,
network disabled for the measured inference. The PWA test opened a fresh offline
page, verified saved bundles, loaded a new worker, and recorded no inference
network requests. `navigator.onLine` was false.

| Observed measure | F32 | INT8-stored |
| --- | ---: | ---: |
| Exact complete answers / planned | 0 / 15 | 0 / 15 |
| Valid integer format / planned | 0 / 15 | 0 / 15 |
| EOS termination / planned | 3 / 15 | 3 / 15 |
| Partial / errors / cancelled / not run | 12 / 0 / 0 / 0 | 12 / 0 / 0 / 0 |
| Median generation round-trip; range | 17.80 ms; 7.00–23.60 ms | 24.30 ms; 9.60–30.50 ms |
| Correct complete answers per second | 0.000 | 0.000 |
| Raw text agreement | 15 / 15 paired outputs (100%); agreement is not correctness | |

Each prompt family scored 0 / 3 exact answers for each model, with 3 / 3
verbatim text agreement. Twelve outputs per model reached the 16-token limit
without EOS and counted as partial. INT8-stored was slower in this single
headless-browser run; this does not establish a general speed result.

Two prior completed preview runs remain separately reported in the static
reader: `0d34d1273152` (F32 median 17.40 ms, range 7.90–36.50 ms; INT8-stored
21.70 ms, range 10.10–39.20 ms) and `1dfd67e9363a` (F32 median 20.20 ms,
range 10.50–29.90 ms; INT8-stored 29.40 ms, range 14.80–46.50 ms). Each had
0 / 15 exact answers per model, 3 / 15 EOS, and 15 / 15 raw text agreement.
Runs are not pooled and no run is selected as a representative speed result.

## PWA, route, and accessibility checks

`test:pwa` passed on build `c93e9551090d` in Chrome `159.0.8154.58`:

- Seven routes (`/`, `/learn/`, `/evidence/`, `/labs/`, `/math/`, `/support/`,
  `/legal/`) at 390 px and 1440 px with JavaScript enabled and disabled:
  28 route/viewport states passed.
- Landscape 844 × 390: no horizontal overflow.
- Homepage local demo completed in the browser (29 output characters; model
  stopped at its 16-token limit). This is a functionality check, not a
  correctness score.
- Offline shell had 54 cached assets; model weights were not auto-cached. A
  fresh offline tab loaded previously saved and verified model bundles into a
  new worker and completed local homepage inference. Inference requests during
  the Efficiency Lab run were empty. Corrupted saved weights were rejected and
  comparison recovery succeeded. The legal route remained visible offline under
  service-worker control.
- Light/Day, Dark/Low-glare, and Red relief controls exposed 44 px targets;
  Escape restored focus from the accessibility menu. The separate theme and
  accessibility regression suite passed 174 assertions.
- Synthetic cancel and hidden-page checks retained all 15 scheduled entries as
  cancelled and did not resume automatically; these mocks ran no model
  inference.
- Physical iPhone/Safari and VoiceOver were not tested.

The no-JavaScript Labs reader now places the protocol and the actual result
before the collapsed historical checkpoint archive. The latest completed run
and two earlier runs remain readable in static HTML. The static regression
checks route targets, the displayed values, their chronology, and no-JavaScript
content.

## Regression and build record

Commands and observed outcomes:

1. `pnpm --filter @workspace/archon-site run test` — passed all named site
   checks, including Efficiency Lab scorer/privacy, static-reader order, math
   reference, seven-locale copy, accessibility, and evidence contracts.
2. `pnpm --filter @workspace/archon-site run typecheck` — passed.
3. `ARCHON_PREVIEW_URL=http://127.0.0.1:22435 pnpm --filter @workspace/archon-site run test:pwa`
   — passed the 28 route/viewport states and offline checks listed above.
4. `PORT=8081 BASE_PATH=/__mockup pnpm run build` — passed. This root command
   runs the monorepo tests, typecheck, and package builds. Python unittest
   reported 201 tests, all passing; the candidate validator remained
   `candidate-not-approved`.
5. `git diff --check` — passed.

The root build generated preview identity
`16ce2cebc5bf-clean` from commit
`16ce2cebc5bf632eb60f96d9f582acdcbc255721`; `build-info.json` SHA-256 is
`53b1b1e29ea5e014fda3cc0fa0aeffb45ff084a8886451e09c3ce17c294554db`.

The documented plain `pnpm run build` invocation requires the mockup service's
`PORT` and `BASE_PATH`; the successful root build used both configured values.
The build emitted an existing warning that Python NumPy is unavailable, plus
the frontend chunk-size warning. No package was installed. No NumPy/PyTorch
startup comparison or full-model efficiency benchmark was run in this pass.

## Protected artifacts and limits

SHA-256 values were checked before and after the implementation; the public
model bundles, source checkpoint, tokenizer, and diagnostic fixture remain
unchanged:

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Public F32 bundle | 384,120 | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| Public INT8-stored bundle | 108,472 | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |
| Public model manifest | 1,186 | `b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1` |
| Source checkpoint | — | `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593` |
| Tokenizer | — | `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137` |
| Five-case fixture | — | `1250efb92fbbf038ec558a760578a5bb69b576db1c825615cda1eaee263e9c05` |

No training or optimizer steps occurred. No held-out data, locked queues, or
replication seeds were accessed. The historical 100-case baseline and other
research evidence were not edited. No weights, tokenizer, architecture, or
inference behavior were changed. Joules, correctness per joule, battery change,
thermal behavior, physical iPhone results, and physical-device performance
remain unknown.
The separate December 16 100-case result remains 0 / 100 exact answers and
77 / 100 raw-completion agreement; it is not this five-case Efficiency Lab
result.

The browser screenshot tool retained an older cached Labs reader during visual
capture; it is not used as evidence of the current rendering. Current HTTP
build-info, built static HTML, and the fresh-context route/PWA test were
verified separately.

## Source and artifact references

- Implementation: `artifacts/archon-site/src/lib/efficiency-lab-contract.ts`,
  `src/workers/efficiency-lab-fixture.ts`,
  `src/workers/public-bpe-comparison-worker.ts`,
  `src/components/efficiency-lab-panel.tsx`, and
  `src/components/g4lo-quantized-exercise.tsx`.
- Static reader: `artifacts/archon-site/public/labs/index.html`.
- Contract/static/browser checks:
  `artifacts/archon-site/scripts/test-efficiency-lab-contract.mjs`,
  `test-release-static.mjs`, and `test-pwa-preview.mjs`.
- Input fixture:
  `artifacts/archon-site/public/evidence/data/2026-12-16-int8-drift-audit.json`.
- Machine-readable SHA-256 inventory:
  `docs/research/artifacts/2026-12-24-efficiency-lab-v0.1-manifest.json`.

## Homepage artwork placement · 24 December 2026

The owner supplied a Quantum Needle infographic and asked for it as a small
supporting element near the bottom of the homepage, not as a hero image. The
implementation adds a compact, right-aligned figure after the local demo and
links it to the dated December 19 Evidence checkpoint. The no-JavaScript
homepage contains the same figure and link. No model, training, score, or
research claims were changed.

The supplied 1536 × 1024 pixel PNG was converted to a 900 × 600 WebP for the
page. The served asset is 181,534 bytes with SHA-256
`fe8af7968e87ade85fe959e678efb96c7be6221e9ef070dd68ed2226e23b9b1a`.
Its aspect ratio is retained, it lazy-loads, and its CSS width is capped at
18rem on narrow screens. The asset remains separate from model-download and
offline-weight handling.

Source paths: `artifacts/archon-site/src/App.tsx`,
`artifacts/archon-site/index.html`,
`artifacts/archon-site/public/site-portal.css`,
`artifacts/archon-site/public/assets/archon-december-research-snapshot.webp`,
and `artifacts/archon-site/scripts/test-release-static.mjs`.
The static regression checks bind both homepage renderings to the optimized
asset and its hash. `pnpm --filter @workspace/archon-site run test`,
`pnpm --filter @workspace/archon-site run typecheck`, and
`PORT=8081 BASE_PATH=/__mockup pnpm run build` passed. The root build ran all
201 Python tests successfully. Browser screenshots were taken at 390 × 844 and
1280 × 900 CSS pixels; the full-page capture did not force the lazy image into
view, so a direct hash-target capture is needed to visually confirm the image
itself.
