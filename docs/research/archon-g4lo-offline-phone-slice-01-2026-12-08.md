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
