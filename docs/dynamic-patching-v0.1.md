# Archon Dynamic Patching V0.1

**Status:** Bounded software prototype in the workspace Device Lab; not
published or physically validated. The fixed examples are project-authored data
fixtures. Patch activation requires a separate, explicit user action.

## What this experiment changes

Dynamic Patching V0.1 can activate one local, declarative JSON overlay against
the existing public BPE pilot:

1. **Knowledge note:** adds a bounded text entry to the experiment's local
   lookup fixture. It does not insert knowledge into model weights.
2. **Math correction:** rejects a fixed candidate value and calls the existing
   `calculateG4loDisplacementFixture(3, 4)` helper. The fixture returns the
   numeric denominator 5 for its declared inputs. This checks only the labelled
   3–4–5 fixture; it does not assign universal G4LO units or resolve the
   complete formula.
3. **Runtime setting:** lowers the BPE worker's per-run generation cap from 16
   tokens to 8. The existing verified F32 and experimental INT8 files are
   reused; no second model or weight copy is loaded. Both still compute through
   the existing dequantized floating-point runtime.

The immutable checkpoint, architecture, tokenizer, resource admission rules,
human authorization rules, and safety policy are not patch targets. The
prototype does not train, modify tensors, execute source code, access tools,
change ProofGate policy, install remotely, or activate automatically.

## Manifest and validation

Each V0.1 package has a versioned manifest naming:

- patch identity and version;
- patch type and target component;
- compatible browser-runtime version and public BPE source-checkpoint SHA-256;
- payload SHA-256;
- project fixture provenance, date, and local-only scope;
- dependencies and conflicts;
- maximum payload size and declared additional-memory bound; and
- a rollback method to the immutable baseline.

The validator rejects malformed UTF-8 and JSON, unknown schema fields, unknown
patch types, invalid digests, mismatched payload hashes, incompatible base
identity, missing dependencies, active conflicts, oversized data, excess
declared memory, and runtime limits that would raise the existing generation
cap. The accepted payload schemas contain only text data, a fixed fixture ID,
or a lower token cap. There is no executable-code field.

A SHA-256 match establishes only that bytes match the digest in the presented
manifest. It does **not** establish who authored the package or whether its
content is trustworthy. Provenance is displayed for review; there is no signed
patch publisher or owner identity binding.

## Approval, activation, evidence, and rollback

The Lab requires the user to inspect a manifest, check an approval box, press
**Approve patch**, and separately press **Activate at safe boundary**. The
parent page checks the existing inference worker's busy state synchronously;
the store also rejects an activation request unless the patch has a recorded
approval and the worker is idle. Only one overlay may be active at a time.

The browser-local IndexedDB journal appends metadata events for proposal,
rejection, approval, prepared activation, activation, rollback, and recovery.
An activation first records a pending intent while the immutable baseline
remains active. A second IndexedDB transaction changes the active pointer and
records activation together. If the page or transaction is interrupted before
that commit, the next initialization resets the pending activation to baseline
and appends a recovery event. Each transition is bounded by a 200-event journal
cap, with a recovery slot reserved. The patch store is limited to eight
packages; payload and memory bounds are checked before activation.

These are append-only operations in this prototype's interface, not a
tamper-proof service. The local database is unencrypted, can be modified by
same-origin code or a person with access to the browser profile, and can be
erased by browser storage clearing. No prompt or raw model output is recorded.
Patch content and event metadata stay local; no network request or telemetry is
added by this subsystem.

The journal is separate from Anchor's existing `AnchorLedger`, which records
signed `GENESIS` and `COMMIT` state transitions. The app does not currently
expose a production `ProofGate` interface for these patch events. The checkbox
and buttons are a prototype human-review step, not authenticated owner approval,
ProofGate enforcement, or authorization to change G4LO state.
The implementation reuses only Anchor's standalone displacement-fixture
function; it does not instantiate a production MathCore service or substitute a
new verifier for one.

## Test status and evidence boundary

The deterministic test suite covers package encoding and hashes, strict UTF-8,
schema rejection, corruption, base mismatch, dependency and conflict handling,
resource limits, attempted executable/safety fields, unapproved and unsafe
activation gates, interrupted-write recovery logic, rollback to baseline, and
the existing G4LO helper. Browser checks exercise actual BPE inference at the
reduced cap, explicit approval, busy-worker rejection, IndexedDB persistence
through offline relaunch, rollback to the 16-token baseline, and recovery from
a simulated pending activation. Static Device Lab text remains available with
JavaScript disabled. Automated browser measurements do not establish physical
iPhone behavior.

**Workspace verification on 7 December 2026:** the Archon inference suite
passed 36/36 tests; the full workspace build completed with all package tests
and typechecks; the release-routing check passed; and the PWA suite passed in
Chromium 155. That browser run confirmed the overlay reduced the existing
worker's actual generated-token cap from 16 to 8, survived an offline relaunch,
and returned to byte-for-byte-equivalent model text after rollback once
volatile timing lines were excluded. It also recovered both a simulated
interrupted activation and a deliberately corrupted saved patch to the
immutable baseline. The same run exercised no-JavaScript Device Lab reading,
375/390/430-pixel widths, keyboard focus, and the existing offline model
recovery flow. These are workspace/Chromium results, not physical iPhone
acceptance.

Patch-validation elapsed time is observed with the current browser's
`performance.now()`. If the browser exposes a heap reading, the UI labels it as
a noisy page-wide delta, not memory attributable to the patch. Otherwise it
reports that heap memory is not exposed. No phone memory, energy, battery, or
thermal measurements are claimed.

## Future weight changes

Neural parameter deltas, adapters, and learned overlays are **future research
only**. They require a compatible model architecture, tokenizer and exact base
checkpoint binding, independent integrity and provenance review, resource
accounting, evaluation, and a separately reviewed authorization/rollback
design. They are not implemented here. G4LO's deterministic `WeightDelta`
records describe state changes and provenance; they are not neural-network
parameter deltas or adapters.

## Reproduce the software checks

From the workspace root:

```sh
pnpm --filter @workspace/archon-inference run test
pnpm --filter @workspace/archon-site run typecheck
node artifacts/archon-site/scripts/test-release-static.mjs
pnpm --filter @workspace/archon-site run test:pwa
```

The PWA browser suite uses Chromium and the existing public BPE bundles. Keep
the physical iPhone Safari, Home Screen relaunch, VoiceOver, suspension,
storage-eviction, battery, and thermal checks pending until performed on a
physical device.
