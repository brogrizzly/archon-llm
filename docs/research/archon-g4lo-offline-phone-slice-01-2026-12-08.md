# Archon × G4LO Offline Phone Slice 01 — One Triangle

**Checkpoint date:** 8 December 2026  
**Maturity:** `HYPOTHESIZED`  
**Proposed branch:** `prototype/offline-phone-slice-01`  
**Working principle:** Prove the machine before expanding the intelligence. Assimilate before you accumulate.

This is a staged research proposal with a small deterministic and adversarial
software prototype. It is not a production runtime, a completed G4LO
integration, a model benchmark, or physical-device evidence.

## Checkpoint identity and release boundary

- The supplied Archon checkpoint was
  `3f8c645794ca4e027e02b0130a57b51ceb8eade0`. Before implementation, the
  workspace `main` and GitHub `origin/main` both resolved to that exact commit.
- Work began on the new branch `prototype/offline-phone-slice-01`; `main` was
  left unchanged.
- The public website is `https://archon-llm.replit.app`. Its freshly-read
  `/build-info.json` reported short commit `8912bd997605`, which does not match
  the supplied source checkpoint. This slice has not been published. Production
  parity is therefore not established.
- Public route observations during the audit: `/`, `/labs/`, and `/math/` loaded
  at 390 × 844 and 1440 × 1000. The homepage had no mobile horizontal overflow;
  direct `/math/` no-JavaScript reading loaded the math guide. The public
  Device Lab did not yet contain this slice. Physical Safari, airplane-mode,
  VoiceOver, battery, thermal, and timing checks were not performed.
- The existing app build reported a JavaScript chunk slightly above 500 kB.
  Some experimental sections already load lazily; this slice is intended to
  remain lazy-loaded. Bundle size is still an open efficiency concern.
- In the existing preview browser suite, route/viewport and no-JavaScript
  checks passed before one accessibility Escape/focus assertion failed. A
  separate focused browser probe of the same disclosure control passed. This
  discrepancy remains an automation/reproducibility issue to resolve; it is
  not recorded as an accessibility pass.

## Interface inspection

The project was inspected without copying or modifying the separate G4LO
repository. At the time of this checkpoint, its `main` was
`c2b3c5d530dc575e10eda93fb13df022f93d4324`.

- G4LO `MathCore.validateProposal` accepts a generic proposal and routes it
  through schema and gate-stage validation. It does not expose a triangle
  measurement API or an Archon triangle state binding.
- The inspected `src/core_runtime/v0ProofGate.ts` contains a deterministic
  token-counter gate demonstration, not a production authority or a
  triangle-specific ProofGate contract.
- The inspected Watch UI reads a Zustand workspace-load store. It does not
  supply physical iPhone battery or thermal sensors.
- G4LO ledger types describe application-specific state records. They do not
  establish encrypted persistence or owner authentication for this slice.
- Archon's existing `AnchorCore` and AES-GCM vault are real local interfaces,
  but the implementation imports Node filesystem and crypto APIs. It is not a
  browser-ready triangle adapter, and Anchor's unresolved mathematical
  semantics must not be filled in here.

Therefore, the browser slice uses **explicit software substitutes** for Watch,
the Archon proposal, Anchor binding, independent MathCore recomputation,
ProofGate, human authorization, and a session ledger. It does not claim direct
integration with any of those production components.

## Research question and bounded fixture

The first question is whether one small, inspectable request can be parsed,
recomputed, checked, explicitly approved, recorded, and replayed without
pretending that a language model, physical device, or full G4LO stack was used.

The fixed unitless points are:

```text
A = (0, 0)
B = (4, 0)
C = (0, 3)
```

The determinant area and Euclidean perimeter are:

```text
area = |det(B − A, C − A)| / 2
     = |4 × 3 − 0 × 0| / 2
     = 6

AB = 4
BC = 5
CA = 3
perimeter = AB + BC + CA = 12
```

These values are exact for the fixture. They do not prove universal
mathematical truth verification.

## Input contract

The same canonical state can arrive in either of two explicit formats.

**Strict UTF-8 text**

```text
A=(0,0); B=(4,0); C=(0,3)
```

The grammar is intentionally narrow: named points A, B, C in that order,
finite decimal coordinates, and explicit separators. Invalid UTF-8, lone
surrogate strings, additional fields, or ambiguous notation are rejected.

**Strict JSON**

```json
{
  "schema": "archon.triangle.v1",
  "operation": "triangle.measure",
  "unit": "unitless",
  "points": {
    "A": { "x": 0, "y": 0 },
    "B": { "x": 4, "y": 0 },
    "C": { "x": 0, "y": 3 }
  }
}
```

The parser rejects duplicate keys, malformed JSON, non-finite numeric values,
unknown or missing fields, unknown operations, incorrect units, degenerate
triangles, invalid UTF-8, and input larger than 2,048 UTF-8 bytes. Text and JSON
are normalized to the same sorted-key canonical state before its digest is
computed. A changed coordinate produces a different state digest.

## Proposed pipeline and actual software boundary

| Proposed role | Slice 01 implementation | Boundary |
| --- | --- | --- |
| Ingress | Strict text and JSON parser | Local software parser; no G4LO ingress |
| Watch | Simulated battery/thermal fixtures; otherwise `UNKNOWN` | No physical sensors |
| Archon bounded proposal | Deterministic candidate or selected adversarial mock | No model is loaded or executed |
| Anchor binding | Fixed schema, canonical input digest, fixed policy digest | Not `AnchorCore` |
| MathCore | Separate determinant/`Math.hypot` recomputation | Prototype calculator, not G4LO MathCore |
| ProofGate | Candidate schema, state binding, math comparison and bounded test verdict | Prototype gate, not production ProofGate |
| Human | Explicit approve or decline action | Browser action is not authenticated identity |
| Ledger | Session-memory-only hash-chained events | Not durable or encrypted |
| Replay | Recompute the deterministic geometry and verify the event chain | Replays state, never a model output |

The no-model deterministic and adversarial mock modes are implemented first.
The following comparison modes remain proposals:

1. Isolated local-model output with no authority to commit.
2. Local-model proposal reviewed through a real G4LO/Anchor integration.

Both require separately reviewed interfaces, offline provisioning, resource
controls, and physical evidence. They are unavailable in this slice.

## Receipt and event record

Each software execution receipt records:

- maturity and evidence class; deterministic versus adversarial mock mode;
- `actualModelExecution: false` and model manifest `null`;
- network observation scope (slice-originated calls only; browser, operating
  system, and network-device traffic are not observed);
- input format and byte count, candidate, independent math result, gate and
  reasons, human decision, and commit state;
- nullable telemetry, timestamps, and measured browser validation elapsed time;
- build manifest fields, which remain `null` when build-info is unavailable;
- SHA-256 digests for input, fixed policy, previous record, canonical state, and
  receipt.

The session event sequence separates proposal, rejection, approval,
activation, decline, replay, and rollback. Activation prepares an approval and
activation event batch, verifies its chain, and only then replaces the
in-memory ledger state. An interrupted batch leaves the prior active state
unchanged. Replay verifies the chain and reconstructs the active receipt.

SHA-256 is an integrity check, not encryption, provenance, or proof of
authorship. Slice receipts are memory-only and disappear when the page session
ends. No prompt or sensitive user note is collected. This does not satisfy the
future requirement for AES-256-encrypted sensitive persistence; no persistent
receipt store is implemented.

## Resource policy: proposed versus observed

The following limits are proposed for a later physical local-inference slice.
They are not measurements or proof of device capability:

| Resource or control | Proposed policy |
| --- | --- |
| Request size | Maximum 2,048 UTF-8 bytes; enforced by the software parser |
| Context / output | 512 context tokens / 128 output tokens for a future model |
| Concurrent work | One operation at a time |
| Run timeout | 15 seconds target |
| Validation | 100 ms target, measured only as browser software elapsed time |
| Future model class | 0.5B parameters, 4-bit artifact around 500 MB |
| Peak memory | 750 MB target; not measured |
| Free storage | 2 GB target; not measured |
| Battery | Stop testing at 20%; restrict from 21–35%; not measured |
| Session | Five minutes target |
| Network | Zero network after explicit provisioning; not device-verified |
| Thermal state | Serious: stop inference; critical: stop testing; no native telemetry yet |

Unavailable values stay `UNKNOWN` or `null`, never pass. Battery percentage is
not energy. Temperature rise is not heat energy. A browser operation counter,
elapsed time, and battery percentage must not be converted to joules.

## Staged test plan and status

**Stage A — deterministic software.** Strict input normalization, fixed
geometry, candidate state binding, independent recomputation, explicit human
decision, session event chain, rollback, and deterministic replay.

**Stage B — adversarial software mock.** Wrong perimeter, altered state digest,
unknown candidate field, duplicate JSON key, malformed UTF-8, collinear points,
low/restricted battery fixture, serious/critical thermal fixture, missing
telemetry, timeout, interrupted write, and tampered replay.

**Stage C — physical local inference.** Pending. Requires actual verified
weights, actual execution through the existing bounded worker, offline cold
launch, cancellation, and native device measurements.

**Stage D — resource evidence.** Pending. Requires reproducible measurements,
failed-run retention, comparable useful-task quality, and independent review.

### Eighteen acceptance tests

| # | Acceptance test | Status at checkpoint |
| --- | --- | --- |
| 1 | Correct 3–4–5 triangle | Stage A implemented and covered by unit test |
| 2 | Incorrect answer rejected | Stage B implemented and covered by unit test |
| 3 | Collinear triangle rejected | Stage A/B implemented and covered by unit test |
| 4 | Malformed UTF-8 and JSON rejected | Stage A/B implemented and covered by unit test |
| 5 | Unauthorized fields rejected | Stage B implemented and covered by unit test |
| 6 | Changed coordinates/digest rejected | Stage B implemented and covered by unit test |
| 7 | Human decline leaves candidate uncommitted | Stage A implemented and covered by unit test |
| 8 | Airplane-mode cold launch | Pending physical Safari test |
| 9 | Force-close and reopen | Pending physical Safari test |
| 10 | Deterministic state replay | Stage A implemented and covered by unit test |
| 11 | Low-battery stop fixture | Stage B simulated fixture tested; no physical reading |
| 12 | Thermal-stop fixture | Stage B simulated fixtures tested; no physical reading |
| 13 | Timeout/cancel causes no late commit | Software timeout case tested; actual worker cancellation still pending |
| 14 | Tampered ledger rejected | Stage B implemented and covered by unit test |
| 15 | Actual local inference | Pending; no model execution in Slice 01 |
| 16 | Accessibility on device | Automated browser checks pending for the integrated component; physical VoiceOver pending |
| 17 | Missing telemetry remains unknown | Stage B implemented and covered by unit test |
| 18 | Interrupted ledger write does not activate | Stage B atomic in-memory write fixture tested |

The Archon inference package suite reported 120 tests passing after the core
slice was added. This count is not the final root-project or browser-suite
result. Full project regression, integrated preview, no-JavaScript route,
mobile accessibility, and release parity checks remain part of this branch's
verification.

## Physical iPhone protocol proposal

Do not label the iPhone as validated until a person performs and records the
test on the physical device. Five conditions are proposed:

1. Device idle, with no Archon work.
2. Deterministic-only fixture.
3. Local model inference.
4. Maximum brightness and music without Archon.
5. Maximum brightness and music with Archon.

Run each condition for five minutes, three repetitions, with cooling between
conditions. Record actual elapsed time, operation counts, battery observations,
thermal observations, responsiveness, device/browser/build/model hashes,
repetitions, failures, offline state, and accessibility checks. Do not
overheat the device. Battery percentage is coarse observation, not energy
measurement; external temperature is a proxy unless a suitable calibrated
instrument measures heat or power directly. Energy in joules requires
measured power integrated over time.

## Non-goals

This checkpoint does not add original 2B training, a new tokenizer, a general
chatbot, a device mesh, autonomous agents, Morgan as an inference product, a
full workstation, cloud fallback, blockchain, certification, or a release.
“Two Minds,” “Two Machines,” and “Battery is Truth” remain later research
proposals. No large model download is required or started.

## Required follow-up before any release claim

- Finish and rerun the full root test suite, typecheck, site tests, and PWA
  preview checks; resolve or explain the Escape/focus automation discrepancy.
- Verify the new component's mobile layout, keyboard controls, text scaling,
  contrast, reduced motion, screen-reader semantics, no-JavaScript fallback,
  and direct hash navigation.
- Confirm the offline service worker can serve the static slice explanation
  after an offline reload; do not claim actual local inference from that test.
- Compare workspace, GitHub branch, and production metadata. Do not publish as
  part of this checkpoint; production deployment requires separate human
  authorization.
- Perform the phone protocol and capture real evidence before claiming
  airplane-mode inference, thermal safety, battery use, energy, timing, or
  VoiceOver results.

## 9 December 2026 addendum — opt-in local BPE comparison

The workspace extends the earlier software-only slice with an optional actual
inference path. It reuses the existing Device Lab's single public BPE worker
and its already-loaded, SHA-256-verified F32 and experimental row-wise INT8
bundles. It does not create a second model loader, duplicate resident weights,
automatically download files, or call a hosted inference endpoint. The INT8
stored bundle is dequantized and evaluated with floating-point operations; this
is not native INT8 arithmetic.

The model receives a deterministic prompt rendered from the validated
`archon.triangle.v1` state. The independent browser-side geometry routine
computes determinant area and Euclidean perimeter before model execution. Each
model result is accepted only if it is strict JSON using
`archon.triangle.result.v1`, contains exactly the schema, area, and perimeter
fields, and matches both independently computed values within the existing
numeric tolerance. Output agreement between F32 and INT8-stored runs is
recorded separately from correctness against the fixture.

Hard limits in this first UI are 2,048 UTF-8 input bytes, a generated prompt no
larger than 512 UTF-8 bytes, one comparison at a time, output choices of 4, 8,
or 16 tokens, and a timeout choice of 5, 10, or 15 seconds. The shared runner
can impose a lower token cap. A timeout, explicit cancel, page-background event,
worker error, malformed input, or failed comparison does not become an
approvable candidate. Stopping terminates and unloads the shared worker; the
model pair must be loaded and verified again.

The separate page-memory evidence stream distinguishes proposal, validation,
rejection, and human authorization events. It records input/state digests,
model-file digests, build identity, runtime label, candidate summaries,
correctness per model, output agreement, generation timing, total browser
elapsed time, and the `navigator.onLine` hint. It leaves raw prompt and output
text out of the evidence export. The hint does not instrument browser-wide or
device-level traffic. Battery percentage, joules, heat, temperature, and
physical telemetry remain null/unknown. Export requires a user action; evidence
is otherwise lost when the page session ends. SHA-256 checks byte identity but
does not establish source authenticity.

The human approval control only labels the selected result as accepted evidence
for this fixture. It cannot activate a G4LO state change. Anchor binding,
canonical MathCore, ProofGate, Watch, authenticated authorization, and durable
Ledger integration are not implemented by this slice.

### Mandatory independent reproducibility contract

Independent reproducibility is a release requirement for this experiment, not
an optional future enhancement. A person who does not have the owner's account
and does not use a proprietary AI service must be able to run the deterministic
fixture and reproduce or independently replicate the model/device comparisons
using public, redistributable, pinned artifacts.

The current public BPE manifest identifies the 94,528-parameter model, training
seed `7331`, tokenizer digest, source-checkpoint digest, and both public
CC0-1.0 weight files. The published manifest currently specifies:

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| F32 reference weights | 384,120 | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| Experimental row-wise INT8-stored weights | 108,472 | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |
| Training source checkpoint | — | `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593` |
| Tokenizer | — | `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137` |

Before each run, compare the loaded file hashes and byte lengths to the manifest.
SHA-256 confirms byte identity, not authenticity; the public source commit and
manifest must also be pinned. The browser comparison uses deterministic argmax
generation and records the training seed separately from inference settings.
The worker counts prompt tokens with the verified model tokenizer and rejects
the run if prompt plus requested output exceeds the model's 64-token context.
The outer generated-prompt limit remains 512 UTF-8 bytes; passing that byte
limit alone does not imply the model-context check will pass.
The exported JSON records the build commit, model file and checkpoint/tokenizer
hashes, seed, runtime backend, browser user-agent/version, fixed input/state
digests, per-candidate output SHA-256/UTF-8 byte lengths/finish reasons,
acceptance rules, timings, decisions, failures, and nullable physical
telemetry. It omits raw prompt/output text. Every model event is retained in
session memory; after 600 evidence events the UI refuses another run until the
complete JSON is exported, rather than silently dropping old failures.

#### Exact reproducibility versus replication

- Exact deterministic checks require the same source/build identity, canonical
  input/state bytes, model/tokenizer hashes, and the same deterministic fixture
  result. The triangle uses integer coordinates `A=(0,0)`, `B=(4,0)`,
  `C=(0,3)` and must produce area `6` and perimeter `12`.
- Geometry acceptance uses
  `|actual − expected| ≤ 1e−12 × max(1, |expected|)`. The fixed integer
  geometry is exactly representable in binary64; the small tolerance is a
  numerical guard for the independent calculation, not an allowance for model
  quality or arithmetic error.
- Model output agreement means exact equality of generated text and finish
  reason. It is reported separately from strict-schema correctness and
  independent geometry validation. Agreement alone never passes correctness.
- Performance has no declared pass threshold. Run at least three supervised
  trials per condition; report each trial, all failed/stopped runs, median and
  range, and exact browser/device/build/model identifiers. Do not compare raw
  timings across devices as if they should match.
- Deterministic replay, statistical replication across seeds/examples, and
  device-performance repeatability are distinct evidence classes. Report
  missing seeds, missing telemetry, and unavailable devices as unknown, not
  passes.

#### Clean-environment reproduction

Use a clean checkout at the exact `build.commit` value in the exported evidence.
The current documented toolchain is Node.js `24.22.3` and pnpm `10.26.1`;
record actual versions if they differ. The website build also needs Python 3.13
and the pinned PyTorch dependency listed in `archon/requirements.txt`, because
the build regenerates the public model files from the tracked checkpoint.

```sh
git clone https://github.com/brogrizzly/archon-llm.git
cd archon-llm
git checkout <build.commit from the exported evidence>
pnpm install --frozen-lockfile
python3 -m pip install -r archon/requirements.txt
PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build
pnpm --filter @workspace/archon-inference run test
pnpm run typecheck
```

For a local build, the public CC0 model files must be provisioned from the
project's public Offline Model Bench or rebuilt from the documented checkpoint;
verify their hashes before use. A clean browser profile can run the fixture
without an owner account or AI API key. In the website, load the public F32 and
INT8-stored files explicitly, confirm both digests, then run the fixed triangle.
For cold-offline trials, provision first, save the verified files, disconnect
the network, relaunch, and preserve both success and failure exports. The
`navigator.onLine` value is only a browser hint; it does not prove zero device
traffic.

The JSON schema is `archon.triangle-model-evidence.v1`. It includes fixture
definition, tolerance and rule, clean-environment prerequisites/commands,
runtime information, per-attempt proposal/validation/rejection/authorization
events, model/build hashes, per-candidate output hashes and finish reasons,
timing, and failure details. The raw prompt and generated text remain omitted.
Do not remove failed trials when calculating repeated-trial summaries.

Independent third-party clean-checkout replication has **not** yet been
reported. A successful test in the maintainer's Replit workspace or its
Chromium automation does not satisfy that requirement. Physical iPhone, Safari,
VoiceOver, cold relaunch, battery, thermal, and resource results also remain
pending.

#### Maintainer-workspace verification (9 December 2026)

- `pnpm run typecheck` passed.
- `pnpm run test` passed: Anchor core 21 tests, Archon inference 122 tests, and
  Python 82 tests. Website static checks also passed, including the 68-assertion
  Day 27 suite, 14 benchmark-import checks, and the seven-locale/five-stage
  learning-journey contract.
- The production website build completed. It reports a 515.62 kB minified
  application JavaScript chunk (159.73 kB gzip), above the 500 kB warning; this
  is an open bundle-size optimization item, not a test failure.
- Chromium 155 PWA automation passed the four routes at 390×844 and 1440×1000,
  with JavaScript both enabled and disabled (16 route/mode combinations). It
  exercised verified public model files, background/cancel behavior, offline
  relaunch and actual local One Triangle inference, a corrupted saved-weight
  rejection/recovery, and separate output-agreement/correctness fields. The
  automated browser is not physical Safari or an independent device.
- A prompt/context mismatch found during the earlier browser run was preserved
  as a test failure and corrected: a prompt that passed the UTF-8 byte limit
  still exceeded the model's 64-token context. The current worker counts tokens
  with the loaded tokenizer before inference and rejects requests whose prompt
  plus output cap exceeds context.
- A clean isolated Git worktree at checkpoint
  `87bba5d0fa67ea2b3a0a1e15f90fa5c95fe112ec` reproduced the frozen-lockfile
  dependency install from the local pnpm cache, website build, typecheck, and
  test suite without an owner account or inference API. The clean-checkout suite
  passed 21 Anchor tests, 122 inference tests, and 82 Python tests; two Python
  private-bundle tests correctly skipped because private workspace artifacts
  were absent. This worktree used the preinstalled Replit Python 3.13/PyTorch
  2.15 environment, so a fully independent Python toolchain installation is
  still unverified.
- Independent third-party reproduction remains pending. No production
  deployment or GitHub push was performed for these changes. Physical iPhone,
  VoiceOver, battery, temperature, and energy results remain unknown.

### Workspace handoff for the physical iPhone

This is a manual protocol, not a claim of completed device validation:

1. Provision the app shell and both public BPE files while online. Confirm the
   displayed file hashes, then opt to save them on the device and keep a
   separate Files backup.
2. Relaunch the installed web app in airplane mode. Confirm the shell opens
   and the saved model pair verifies. If a file is missing or fails integrity
   verification, stop; reselect verified files after reconnecting.
3. Open `/labs/#offline-phone-slice-01`. Select **Actual local BPE F32 / INT8-stored comparison** and run one fixed triangle. Choose the 4-token cap and 15-second ceiling for the first trial. Export JSON explicitly.
4. Repeat after a force-close/relaunch. Record the device, iOS/Safari or Home
   Screen build, browser build identity, model hashes, elapsed times, failures,
   accessibility observations, airplane-mode state, and coarse battery and
   thermal observations separately.
5. Compare with the proposed idle and maximum-brightness/music conditions only
   when a person can supervise and cool the device between runs. Do not run an
   automatic stress loop. Stop for serious heat or discomfort. Do not convert
   battery percentage or temperature change into joules.

The two model outputs are generated sequentially by the current worker, so
elapsed time and per-model timings describe this browser implementation, not a
future native INT8 backend. The browser's offline indicator does not prove the
absence of all device traffic. A successful Chromium/PWA check is not physical
Safari, VoiceOver, iPhone thermal, battery, or energy evidence.

### Addendum verification status

The code now implements actual local browser-worker comparison, strict model
result validation, separate evidence events, explicit approval/decline for the
evidence label, JSON export, configured time/token caps, cancellation, and the
existing hidden-page worker stop. Automated test outcomes are recorded in the
release handoff after the full regression and PWA checks run. Until those checks
are complete, this addendum does not claim their success. Physical iPhone
acceptance remains pending.
