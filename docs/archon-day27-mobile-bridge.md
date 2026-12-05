# Archon Day 27: bounded mobile prompt bridge

**Status:** `BOUNDED_PROTOTYPE` / `HYPOTHESIZED`; `SOFTWARE_MODEL_ONLY`;
`physicalValidation: false`; `requiresReplication: true`.

This is an isolated Archon LLM prototype under
`artifacts/archon-site/src/prototypes/day27/`. It connects the existing native
chat textarea and local inference worker to a digest-bound proposal receipt.
It does not create or modify the separate 4LO project, Anchor state, or the
Anchor state Ledger.

## Input and model boundary

- The browser keeps the native textarea for typing, paste, Unicode, IME, and OS
  keyboard dictation. It reports `native-paste` only when the browser exposes
  an `insertFromPaste` input event. OS dictation and other unobservable input
  paths remain `unknown`.
- A local chat job has a 60-second watchdog. If the worker stalls, it is
  terminated, the runtime returns to not-ready, and the draft remains available
  for a user retry. A page-background event during envelope preparation or
  execution stops the submission and prevents auto-resume.
- Optional browser speech remains off until explicit consent. The browser or
  its speech vendor may process audio remotely. Speech text is inserted into
  the editable draft and is never auto-submitted.
- One explicit **RUN** creates one opaque intent ID. The full, exact prompt is
  validated as well-formed UTF-8, preserved without Unicode normalization, and
  capped at the existing 512 UTF-8 bytes. Context includes the input modality,
  the online/offline observation, runtime ID, and verified model identity.
- The runtime computes a full SHA-256 request digest over a domain-separated,
  length-framed combination of the exact prompt bytes and canonical JSON
  context bytes. The timestamp is not included. The opaque intent ID is the
  idempotency key; repeating the same prompt with a new ID is a deliberate new
  intent.
- The expected model identity comes from the already digest-verified worker
  load result. A completion is rejected unless its request reference is known,
  its full request digest still matches, and the worker's actual model digest
  matches the verified runtime identity.
- A receipt records expected request digest, response digest, actual model
  identity, finish reason, token count, and connectivity observation. Copying
  assistant output is allowed only when its exact UTF-8 text matches the
  in-memory receipt's response digest. User text remains an explicit native
  clipboard action.

## Persistence, retry, and privacy

- A single IndexedDB read/write transaction atomically claims an intent across
  tabs. A completed intent replays its receipt without another model run;
  an active claim blocks a second run; failed claims can be retried. The
  60-second lease permits recovery after a page disappears. New intents remain
  independent even when their prompt text is identical.
- At most 200 receipt records are kept. **Clear** explicitly deletes those
  local receipts as well as the visible in-page conversation. Browser storage
  can still be cleared or evicted; it is not a server backup or an owner
  identity boundary.
- The default browser path stores digest/receipt metadata only. It does not
  persist prompt text, model output, audio, or G4LO coordinates and adds no
  telemetry or external request. `sessionStorage` may hold the opaque intent
  ID and request digest long enough to bind a retry after reload.
- SHA-256 is not confidentiality. Short or guessable prompts can be tested
  against an unkeyed digest. Do not use sensitive prompts in this prototype;
  no keyed browser digest or owner-authenticated encryption key is configured.
- The existing `Aes256GcmVault` is Node.js-only (`node:crypto`); the existing
  file Ledger is also Node.js-only. The browser does not import or emulate
  either. The bridge accepts an optional Vault interface for isolated
  integration, and its test uses the real existing AES-256-GCM Vault with AAD,
  authentication failure checks, and a retry after an injected Vault failure.
  Base64 is only the Vault's byte encoding; it is not encryption.
- `navigator.onLine` is stored only as an observation. It does not prove that
  every device network path is disabled. The inference worker remains local
  and has no remote fallback.

## Authority and 4LO boundary

Receipts are model proposals, not mathematical proofs, approvals, or commits.
They are labeled `HYPOTHESIZED`, `BOUNDED_PROTOTYPE`, and
`SOFTWARE_MODEL_ONLY`; `physicalValidation` stays false and
`requiresReplication` stays true. The feature has no tool access, state write,
MathCore decision, ProofGate result, or human authorization path. Anchor's
existing `AnchorCore.commit` remains the separate state-change boundary and
requires its signed authorization; the bridge does not call it.

The exact pinned source
[`EnergyProofEngine.ts`](https://github.com/brogrizzly/4lo/blob/62edfb6ad70897fa15ae87cec543641ba05eec18/src/core/mathcore/EnergyProofEngine.ts)
was checked before deciding not to import it. In that file,
`EnergyProofEngine.validateBaseStateBinding(expectedBaseDigest: string,
actualBaseDigest: string, path = "baseStateDigest"): void` and
`EnergyProofEngine.verifyReplayId(proofRecord: unknown,
processedProofIds: ReadonlySet<string>): { valid: boolean; error?: string }`
are static methods. `computeCanonicalHash(value: unknown): string` is an
exported standalone function, not a class method. These G4LO helpers validate
proof/base-state replay concepts, not a local prompt envelope. The bridge
therefore uses its own narrowly scoped digest framing and does not bundle the
energy engine or invent a second G4LO authority.

## Automated evidence

Run:

```sh
node artifacts/archon-site/scripts/test-day27-mobile-bridge.mjs
pnpm --filter @workspace/archon-site run test
pnpm --filter @workspace/archon-site run test:pwa
pnpm --filter @workspace/archon-site run typecheck
```

The focused suite covers empty/invalid Unicode, exact UTF-8, canonical
stability, full digest mismatch, unknown references, changed timestamps,
double-tap idempotency, restart replay, intentional repeated prompts,
concurrent claims, Vault failure/retry, actual authenticated encryption and
AAD failure, immutability, response/model binding, receipt-bound copy,
offline-observation metadata, and blocked physical-status promotion. The PWA
suite exercises the actual local worker, offline relaunch, IndexedDB receipt
replay after reload, and absence of prompt/output plaintext in persisted
records.

Automated Chromium checks are not physical observations. No iPhone, Safari,
VoiceOver, OS dictation provider, background suspension, battery, thermal, or
device timing result is claimed here.
