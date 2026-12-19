# December 19 Research and Testing Implementation Record

**Recorded:** 19 December 2026, UTC
**Status:** Implemented and regression-tested in the Replit workspace; review branch only.
**Base context:** GitHub `main` was inspected at
`33e4df396aa73e5eb991d49d9dd937788b76f1c9`; the exact reviewed PR #8 head was
`d1c76be4e9b5ed1238a3e6e120c7e50b71ca4334`; independent six-seed PR #7 head was
`1a585af1a404072dbc94947081f1111f80848fef`. The implementation is on
`review/dec19-research-testing-work`, descended from the PR #8 head and including
the PR #7 work. No main-branch merge, training, holdout access, queue unlock, or
production deployment occurred.

The companion machine-readable results and external hash manifest are
`docs/research/artifacts/2026-12-19-research-and-testing/replit-validation.json`
and `replit-validation-manifest.json`. The earlier signed-scope-by-hash research
manifest was not rewritten.

## Original problem and scope

The December 19 plan combined a correctness-first Archon Micro pilot,
bounded hybrid BLT/G4LO mechanics, new public checkpoint evidence, and
accessibility work. The repository already contained model, tokenizer, fixture,
Anchor, MathCore, ProofGate, Ledger, Watch, website, and offline-reader code.
The implementation needed to connect those existing parts without making a new
engine, changing model behavior, or mistaking a proposed experiment for a
measured result.

**Falsifiable hypotheses:**

1. A standalone runner can reject unauthorized, malformed, mismatched, or
   over-budget AMC-001 runs before any optimizer step, while preserving the
   existing model and tokenizer contracts.
2. Answer-only loss can supervise only the answer suffix (including EOS) while
   keeping input IDs and token exposure identical to the matched full-next-token
   arm.
3. A fresh model initialization, deterministic split manifest, checkpoint
   digest, and stored optimizer/RNG state can make a permitted future candidate
   reproducible and resumable.
4. The Evidence route can present the owner-selected “Quantum Needle of Edge AI”
   infographic and proposal tables accessibly in both the React site and
   static/no-JavaScript reader without changing historical evidence.

This work tests those mechanics and presentation. It does not establish that
training improves mathematical correctness.

## Research boundary and historical results

The unchanged public baseline is the 94,528-parameter BPE Seed 7331 model:
two layers, width 64, four attention heads, vocabulary 320, and 80 next-token
training steps on prose. It is not instruction-tuned. Its public F32 and
INT8-stored weights remain unchanged.

The 16 December diagnostic remains **0/100 exact numeric answers for both
variants** and **77/100 raw output agreement**. The separate earlier direct
UTF-8 validation result of 395/528 is not this task. None of these results is
replaced or improved by this implementation.

AMC-001 remains a draft. Its validation reported:

- 24 candidate runs proposed, each capped at 500 steps (12,000 proposed total);
- development seeds 44/55/66 and replication seeds 77/88/99;
- 16 overfit examples, 85 training examples, and separate development sets of
  25 pair, 85 template, and 10 length cases;
- a 94,528-parameter pinned BPE configuration and a 90,560-parameter
  configuration using the existing UTF-8 byte codec;
- `heldout_test_used=false`, `final_holdout_accessed=false`,
  `training_authorized=false`, `training_started=false`,
  `optimizer_steps=0`, and `inference_calls=0`.

The proposed 16-example overfit check and OOD math evaluation have not run.
Accuracy, valid JSON, abstention, energy, battery, and thermal values remain
`null`. Model-only scores, any future MathCore disposition, and any future
ProofGate disposition must remain separate. MathCore was not invoked by this
preflight; it did not answer model prompts.

The existing 55-checkpoint/26,400-step queue remains locked. The final holdout
was not generated or accessed. The 2,013,399,040-parameter candidate remains a
counted, untrained proposal and was not allocated. Hybrid seed runs
77/88/99/101/111 and the 20 proposed comparison conditions remain unrun.

## Show-your-work: equations, assumptions, and example

For a framed record with token sequence
`z = [BOS, Q, SEP, 1, 2, EOS]`, causal next-token learning uses:

```text
x = z[:-1] = [BOS, Q, SEP, 1, 2]
y = z[1:]  = [Q, SEP, 1, 2, EOS]
```

If the prompt prefix is `[BOS, Q]`, its length is `P = 2`. The final prompt
token predicts the first suffix token, so answer-only mode sets
`y[0:P-1] = -100` and retains `[SEP, 1, 2, EOS]` as supervised targets. The
`-100` value is the existing PyTorch ignored-label sentinel; it is not a token
ID. Both objectives use the same `x`, same framed records, and causal model
semantics; only the loss mask differs.

For batch size `B`, padded context `T <= 64`, and codec vocabulary `V`, the
runner requires:

```text
input_ids X: [B, T]        integer token IDs
labels Y:    [B, T]        integer token IDs or -100
logits Z:    [B, T, V]     FP32 model outputs
```

The masked mean cross-entropy in `archon/micro_training_runner.py` is:

```text
L = -1/N * Σ(b,t where Y[b,t] != -100)
      log softmax(Z[b,t,:])[Y[b,t]]
```

`N` is the number of supervised tokens. The loss unit is nats per supervised
token. Padding inputs use a valid EOS ID and their target labels are ignored;
records are never truncated. Fixtures are exact members of the synthetic
`overfit` or `train` split. Development fixtures are rejected by batch
preparation.

Verified preflight shapes are `[16, 64]` for the frozen overfit set and
`[85, 64]` for training. With pinned BPE, the respective answer-suffix label
counts are 48 and 284, versus 256 and 1,389 full-next-token labels. With the
existing UTF-8 byte codec, the respective counts are 48 and 284, versus 280 and
1,419. These are deterministic fixture counts, not trained outcomes.

## Implementation and code paths

- `archon/micro_training_runner.py` adds one bounded CPU candidate runner. It
  validates the draft registration, verified source/split hashes, exact codecs,
  seed cohort, fixed run directory, CPU-only settings and per-run cap; uses fresh
  seeded model initialization; checks finite parameters/loss/gradients; clips
  gradients; and stores state, optimizer/RNG state, provenance and an external
  SHA-256 sidecar for explicit resume.
- The runner contains no campaign launcher or queue-unlock path. A candidate
  cannot pass the draft registration check. Its OOD scorer accepts already
  produced raw records and reports exact numeric correctness, JSON validity,
  abstention, numeric unknowns, and completion status with separate
  denominators; it does not invoke inference or MathCore.
- `archon/micro_training_batch.py`, `archon/micro_correctness.py`,
  `archon/tokenizer.py`, `archon/model.py`, and existing inference code remain
  the reference contracts. No model architecture, weights, public behavior, or
  Anchor semantics changed.
- `archon/tests/test_micro_training_runner.py` adds focused fail-closed runner
  tests.
- `artifacts/archon-site/src/components/quantum-needle-checkpoint.tsx`,
  `artifacts/archon-site/src/App.tsx`, and
  `artifacts/archon-site/public/evidence/index.html` add the dated Evidence
  checkpoint, tables, accessible image description, and static equivalent.
  The source image is
  `artifacts/archon-site/public/assets/archon-quantum-needle-dec19.webp`
  (2560 × 1712; SHA-256
  `a6d29db71693cc7ae2dc905ab6e3d16ea31914d23218554e908352903c8cc6e1`).
  “Quantum Needle” is explicitly a research metaphor, not quantum hardware or
  an advantage claim.
- `artifacts/archon-site/scripts/test-quantum-needle-checkpoint.mjs` checks the
  static content and image hash. `artifacts/archon-site/scripts/test-pwa-preview.mjs`
  verifies the browser and no-JavaScript route matrix, the current checkpoint
  wording, offline behavior, and the unchanged runtime cap.
- `README.md`, `LEGAL.md`, and `replit.md` carry the project/legal scope and
  links to the dated engineering record. The earlier research document and its
  hash manifest remain unchanged.

### STAR

- **Situation:** a correctness-first pilot and public checkpoint needed to be
  prepared without changing the model, claiming results, or accessing holdout
  data.
- **Task:** build a testable, fail-closed runner and make the proposed scope
  readable and auditable.
- **Action:** reused the existing model, tokenizer, split generator, evidence
  conventions, and site routes; added bounded mechanics, tests, static text,
  accessible tables, and external hash records.
- **Result:** mechanics and presentation passed the checks listed below; no
  AMC-001 training or evaluation was authorized or performed.

### Risk and blockers

- The runner’s `human_approved` authorization is a local declarative JSON
  record, not a signed identity assertion. It is not evidence of authenticated
  human authority; a separately approved and stronger authorization design is
  required before execution.
- The proposed matched campaigns, overfit sanity check, OOD evaluation, hybrid
  model runs, and final holdout remain unrun. No measured training improvement
  exists.
- The build emits a non-fatal >500 kB JavaScript chunk warning and warns that
  `site-shell.js` remains a classic script and `site-theme.css` is resolved at
  runtime. Neither warning prevented the tests or build.
- Physical iPhone/Safari, VoiceOver, energy, battery, thermal behavior, and
  WebGPU adapter/dispatch/parity were not measured in this checkpoint.
- Hosting-provider request retention and logs are not available to this
  workspace audit; no zero-knowledge, no-tracking, or retention guarantee is
  made.

### Five Whys

1. **Why add a runner?** The planned correctness experiment needed repeatable,
   bounded training mechanics before any authorized training.
2. **Why enforce caps and split hashes in code?** A written budget alone cannot
   stop a malformed or changed candidate from reaching an optimizer.
3. **Why keep answer-only and full-sequence objectives separate?** They test
   different supervision hypotheses; mixing them would obscure what the model
   learned.
4. **Why keep the existing BPE model unchanged?** The 0/100 diagnostic must
   remain a stable historical baseline rather than being silently replaced.
5. **Why retain a separate final holdout and human approval?** Development
   scores cannot estimate untouched generalization, and passing mechanics tests
   does not grant scientific or execution authority.

### Async standup

**Done:** a draft-only CPU runner, deterministic fixture verification,
accessible December 19 Evidence checkpoint, and passing automated checks.
**Next:** review the candidate preregistration and decide separately whether
training budgets and any future holdout protocol may be authorized. **Blocked:**
no authorization, no final holdout, no physical device measurements, and no
provider-retention evidence.

## Test commands and measured results

Commands below ran in the workspace on 19 December 2026. A repeated suite run
is reported once here; counts across overlapping suites are not added into a
single “unique tests” number.

| Command | Actual result | What it establishes / does not establish |
| --- | --- | --- |
| `./.pythonlibs/bin/python -m unittest archon.tests.test_hybrid_patch_reference archon.tests.test_micro_training_batch archon.tests.test_micro_correctness archon.tests.test_tokenizer_boundaries archon.tests.test_tokenizer_contract archon.tests.test_tokenizer_stream_protocol archon.tests.test_utf8_byte_codec -v` | 63 passed | Focused fixture, causal batch, codec, and synthetic patch-reference mechanics; not scientific performance. |
| `./.pythonlibs/bin/python -m unittest archon.tests.test_micro_training_runner -v` | 11 passed | Fail-closed validation, mask, checkpoint, resume, interruption, and score-contract tests; no AMC-001 candidate was trained or evaluated. |
| `./.pythonlibs/bin/python -m archon.micro_training_runner validate` | Valid draft; 12/12 AMC fixture artifacts verified; 0 steps; 0 inference calls; heldout and final holdout both false | Registration, fixture, codec, and split-integrity preflight only. |
| `./.pythonlibs/bin/python -m evals.ablation validate` | `valid: true`, no errors | Existing ablation registration/schema validation only; it did not run the hybrid experiment. |
| `pnpm run test` | Anchor Core 21/21; Archon Inference 130/130; Python 175/175; failures 0; TypeScript skipped/todo 0; site scripts passed | Root regression suites. Existing root fixtures performed 14 optimizer updates in temporary pilot test runs; these were not AMC-001. The root Python suite also evaluates its own regression test partition, not the AMC final holdout. |
| `pnpm run typecheck` | Passed across libraries and four configured packages | Static type checking; not runtime or model correctness. |
| `pnpm run build` | Passed: tests, typecheck, and 10 workspace package builds | Build passed with the non-fatal warnings listed above. The site build identity is below. |
| `pnpm --filter @workspace/archon-site run test:pwa` | Passed in Chrome 159.0.8154.58 | Four public routes at 390 × 844 and 1440 × 1000, with JavaScript enabled and disabled (16 combinations), plus 844 × 390 landscape; no horizontal overflow; direct deep links, keyboard, offline shell/model behavior, integrity rejection, and recovery checks. The suite exercised existing smoke-test model inference; it did not run AMC-001 or produce an accuracy result. |
| `identify -format '%wx%h\n' artifacts/archon-site/public/assets/archon-quantum-needle-dec19.webp` | `2560x1712` | Confirms the checked-in infographic dimensions; SHA-256 is recorded above. |
| Synthetic local `POST /api/archon/demo` with `What is 2 + 2? Reply with an integer only.` | HTTP 200; 1,857 ms; response fields were `text`, `finish_reason`, and `model_digest` | One workspace-local server inference request only. It does not establish production availability or answer correctness. The request log recorded method/path/status/response time; the logger serializer omits body content. |
| `git diff --check` | Passed | No whitespace errors in the committed changes. |

The package build also produced a verified offline ZIP: 29 files, 6,860,003
bytes, SHA-256
`53beefcd1ed043074177d84bc13fda5b7718f0462d32ad6769915fc3e3129eb7`.
The browser test observed the app shell offline while leaving model files out of
automatic caching. Its synthetic local inference results and timing are test
outputs, not research measurements; no energy or physical-phone claim follows.

### Privacy and traffic observations

The homepage public demo source (`public-demo.tsx`) loads/verifies public weight
files only after user action and sends the prompt to a local browser worker; it
does not call the server inference route or use a remote fallback. In the PWA
test, `networkRequestsDuringChat` was an empty list for the exercised local chat
flow, and model weights were not in the service-worker cache. The preview build
pre-cached 24 reader-shell files; after the interactive route checks, the browser
reported one cache with 50 asset entries. On the 390-pixel homepage first load,
the test observed 1,017,947 transferred bytes, including 729,045 JavaScript
bytes across 12 resources. These are local-preview observations, not production
traffic or host-retention evidence. Browser-local
benchmark history can be explicitly stored in IndexedDB and can include prompts
and outputs; it is not encrypted or account-bound, per `AGENTS.md`.

The separate workspace API inference route was exercised once with a synthetic
prompt. Its request log contained only the HTTP method, path, status, and
response time. The source serializer excludes the request body; the route’s
error log records the error name, not prompt or output. This does not audit
every browser/network path or production traffic. The host’s retention,
access, and third-party logging policies remain unknown and were not available
for inspection.

## Expected versus actual, and remaining limitations

| Area | Expected | Actual |
| --- | --- | --- |
| Runner authorization | Draft rejects candidate execution | Confirmed: no execution authorization; no optimizer step or inference call |
| Fixture provenance | Hash-pinned synthetic splits, development separated from training | 12 AMC manifest entries and all split hashes verified; final holdout not created or accessed |
| Objective contrast | Same input IDs and exposure; only answer-suffix loss mask changes | Confirmed by batch preflight and focused tests |
| Model outcome | None expected without separately authorized training | No AMC outcome exists; all proposed performance metrics remain null |
| Evidence route | Accessible React and static/no-JS rendering with preserved source image | PWA and content/hash regression checks passed |
| Production/device | No claim without deployment or physical measurement | Not deployed; iPhone, Safari, battery, energy, thermal, and WebGPU results unknown |

The browser’s synthetic inference fixture output was visibly repetitive in this
run. It is not one of the 100-prompt historical correctness scores and was not
included in this report as a new model evaluation.

## Provenance, hashes, and review state

- Workspace branch: `review/dec19-research-testing-work`.
- Source implementation commit: `2959e34f689a37dfe03d431f55f40516f4e405aa`.
- Earlier source commit: `e1d8dc789255874f805060ec16f4d27a77179ea0`.
- PR #8 reviewed ancestor: `d1c76be4e9b5ed1238a3e6e120c7e50b71ca4334`.
- PR #7 inspected head: `1a585af1a404072dbc94947081f1111f80848fef`.
- Main inspection point: `33e4df396aa73e5eb991d49d9dd937788b76f1c9`.
- The original PR #8 research artifact manifest has 9 files and 0 mismatches;
  its manifest SHA-256 is
  `5727f89af42e49b229c0e0749eed2097d7b290459389dadf9f919a287100ef13`.
- The frozen AMC-001 manifest has 12 files and 0 mismatches; its manifest
  SHA-256 is
  `1232684387ee3d7cac1cbd8c5938ebfc3a0077403a137a3d5ad155f58bd32e2f`.
- AMC-001 registration SHA-256:
  `2fd9442559fdfb6753ed091663ba5ab212389821b58e5e6a07f17523e00b9f42`.
- Build identity: version `0.0.0`; source commit
  `2959e34f689a37dfe03d431f55f40516f4e405aa`; working tree clean; identity
  `2959e34f689a-clean`; build timestamp and input hashes are in
  `build-info.json` and `artifact-manifest.json`.

The site bundle label `0.0.0` is package metadata, not a release claim. Full
source SHA, dirty state, build time, and input hashes are recorded separately.
The new validation JSON is covered by its external manifest; neither manifest
hashes itself. This checkpoint is limited to the reviewed GitHub branch; it is
not merged to `main` or deployed.
