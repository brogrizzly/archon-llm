# Threat Model

**Status:** Prototype-focused review, updated 5 December 2026. This is a security
reference, not a certification or guarantee of safety.

## Project Overview

Archon is an independently trained language-model project. The current
checkpoints are small CPU reproducibility pilots, not useful or approved
general-purpose models. A TypeScript library can pass local model proposals to
the Anchor core. The website has a read-only route for the bundled BPE smoke
test, a manual browser-local F32/experimental INT8 comparison for the same
public CC0 BPE pilot, and a separate direct UTF-8 evidence bench. Only the
public BPE files are downloadable; the private seed-11 bundle remains outside
served assets and is user-selected. The model downloads are not automatically
cached by the service worker. The page has no owner identity binding. There is
no production authorizer, resource source, commit endpoint, or production
inference deployment. The HUD is a visual prototype with no connected model
runtime. The unpublished workspace preview now has a user-triggered local
chat dock that uses the same verified public BPE bundles; this does not change
the production deployment.

## Assets

- **Model weights, tokenizer, and manifests** — integrity and provenance must
  remain bound to the checkpoint used for inference.
- **Public BPE comparison files** — two data-only Safetensors bundles are
  intentionally downloadable under the owner's CC0 release authorization.
  Their expected size, SHA-256, architecture, tokenizer, and quantization format
  are pinned in the browser runtime. The F32 file is the reference; the
  experimental row-wise INT8 file stores per-row scales. This does not include
  the private seed-11 evidence weights.
- **Explicitly saved public model files** — only the two pinned, public CC0
  files may be copied to this site's IndexedDB, and only after digest
  verification. They are checked again on read before model activation. A user
  can remove them; browser storage can be evicted, so it is not the only backup.
- **Benchmark session records and exports** — records live in page memory by
  default. A user may opt in to append-only history in this browser's
  IndexedDB, capped at 200 records and 2 MiB; the record can include prompts,
  raw outputs, and manually entered battery/device observations. The person can
  load or delete that local history. It is not encrypted, account-bound, or
  uploaded by Archon; same-origin code and anyone with access to this browser
  profile may be able to read it. A user-triggered JSON download can also
  contain the same details plus browser/runtime identifiers and model settings.
- **Accessibility preferences** — language, maths display, text size and
  contrast are stored only in this browser's local storage. They contain no
  prompts or model output and are not sent to the API. The translated interface
  must not be presented as evidence of multilingual model capability.
- **Training corpus and source-rights records** — the current authored corpus
  has a separate license declaration; future data needs source-level review.
- **Prompts, raw outputs, and audit records** — may contain user-provided text.
  The inference library returns records but does not persist them. Prompts and
  raw outputs must not be logged.
- **Workspace chat state and metadata export** — the chat transcript and draft
  exist only in current page memory. Its separate user-triggered JSON export
  contains character count, source, timestamp, outcome, connectivity hint,
  copy result, local timing/token counts, and model digest; it excludes prompt,
  transcript, output, and G4LO coordinates. This feature does not persist chat
  or write to Anchor's state Ledger. The export file is user-managed and can
  be copied or retained outside the app.
- **Day 27 proposal receipts** — one opaque per-intent ID and full request
  digest bind each local inference to a verified model identity; IndexedDB
  atomically deduplicates submissions and stores the receipt, not prompt or
  output plaintext. The digest is unkeyed and may be guessable for short
  prompts, so this prototype must not be used for sensitive text. Records are
  local, capped at 200, and have no owner identity binding; explicit Clear
  removes them, and browser storage may be evicted. No telemetry is added.
  Browser code has no access to Anchor's Node-only Vault or file Ledger. An
  optional injected Vault is tested against the existing AES-GCM implementation
  but is not configured in the browser.
- **Dynamic Patching V0.1 data and events** — three project-authored JSON
  fixtures are validated locally and stored in a separate IndexedDB database
  only after the user reviews and proposes them. The store permits up to eight
  patch packages and 200 metadata events, is unencrypted and not account-bound,
  and can be modified or cleared through the browser profile. Event records
  contain patch IDs and digests, not prompts or model outputs. Digests do not
  authenticate an author. Do not put sensitive facts into future patch data.
- **Optional browser speech** — off by default and only started after explicit
  consent. Browser/vendor speech processing may be remote and may not work
  offline. Archon does not store audio; this is not a guarantee about browser
  or OS processing.
- **Private experimental evidence weights and reports** — stored under ignored
  `archon/runs/evidence-v1/` and `archon/private-install/` in the workspace, not
  in website assets or the built app shell. The browser accepts a local file
  and checks its pinned digest before loading weights. No account identity is
  bound to the page; the bundle is not served by the app.
- **Anchor authorization material, state, and ledger** — unauthorized or
  replayed transitions could corrupt the state history.
- **Workspace secrets and database credentials** — keep in secret storage; do
  not place them in source, fixtures, prompts, or logs.

## Trust Boundaries

- **User/developer to local model:** prompts and training inputs are untrusted;
  enforce byte, context, and schema limits. The browser evidence bench allows
  at most 87 UTF-8 bytes including its fixed answer cue, a 96-token context,
  and eight generated byte tokens. The public BPE comparison is limited to a
  64-token context, at most 16 generated tokens, and two pinned files no larger
  than one MiB each.
- **Python inference to TypeScript adapter:** generated text is untrusted until
  strict parsing and validation succeed.
- **Resource snapshot to inference gate:** readings can be stale, incomplete,
  or expressed in invalid units; admission must fail closed.
- **Inference adapter to Anchor core:** model output is only a proposal;
  Anchor validates it against current state and policy.
- **Human authorizer to state transition:** only a trusted signer can authorize
  the exact intent; no production signer is configured.
- **Browser-local model worker:** it receives user-selected file buffers and a
  prompt in memory, verifies exact digests and tensor metadata, performs
  inference without a network call or fallback, and is terminated on
  cancellation or a background visibility event. The public BPE files are
  downloadable without authentication by design; the private seed-11 file is
  not served. The built service worker caches the shell and small model
  manifest, excludes model weights and API responses, and never caches a model
  file after download. One IndexedDB database contains only the two verified
  public bundles. A separate, opt-in benchmark-history database can contain
  prompts, raw outputs, and manual device observations; it uses append-only
  IDs, a 200-record/2-MiB cap, a user-triggered load, and a user-triggered
  delete action. It is not encrypted or tied to an owner identity. The browser worker accepts
  one explicit job at a time, caps prompts at 512 UTF-8 bytes, context at 64
  tokens, generated text at 16 tokens, and benchmark requests at 100 model
  pairs. It stops when cancelled or the page is backgrounded. The workspace
  chat dock uses that same worker; its draft remains until a runtime response
  and remains on error. It does not authorize, validate, or commit Anchor
  changes. Copy is user-triggered. The separate browser-speech feature uses a
  45-second watchdog and discards stale callbacks after stop, close,
  backgrounding, or unmount.
  Dynamic Patching V0.1 uses no second worker and no model files of its own.
  Its strict JSON schemas allow only text facts, one fixed geometry-fixture
  correction, or a lower generated-token cap. The BPE worker independently
  rejects a cap above its verified 16-token maximum. Activation requires an
  explicit approval record, an idle-worker check, and an atomic active-pointer
  plus event commit; interrupted pending activation recovers to baseline. The
  UI check is not owner authentication or ProofGate. The separate IndexedDB
  evidence journal is not Anchor's state Ledger and can be altered by
  same-origin code or cleared by storage eviction.
  A manually downloaded offline-exercise ZIP contains only the built first-party
  static shell, its fixed JavaScript runtime, the two public BPE files, and setup
  instructions. It is not an iOS application or an authentication boundary.
  The ZIP itself is excluded from automatic service-worker caching.
- **HUD to model:** no connection currently exists. Treat future integration as
  a new boundary requiring review.
- **Workspace API/database:** the Archon API includes the public BPE smoke-test
  route and a separate read-only evidence route for development only. The
  evidence route is disabled in production, uses no database, and does not save
  prompts or outputs. Browser-local model inference is separate from that API.

## Scan Anchors

- Python model, tokenizer, training, and local inference: `archon/`.
- Proposal boundary, resource gate, and replay validation:
  `lib/archon-inference/`.
- Deterministic state and authorization rules: `lib/anchor-core/` and `anchor/`.
- Project entry points and status: `README.md`, `AGENTS.md`, and `replit.md`.
- Documentation and evidence: `docs/`, `archon/data/README.md`, and checkpoint
  manifests.
- `artifacts/mockup-sandbox/` is a visual prototype, not a production inference
  surface.

## Threat Categories

### Spoofing

There is no production Archon inference endpoint or configured authorizer. The
public BPE F32 and experimental INT8 files are intentionally served under CC0;
they are not private model weights. The separate seed-11 evidence bundle
remains outside served assets. The API evidence route is unauthenticated inside
the development workspace and must not be exposed as a production or public
service. Future host applications
must authenticate callers and bind signer identity to the exact authorization
intent. Do not treat a browser control or model output as an authorization
credential.

### Tampering

Checkpoint, tokenizer, manifest, resource snapshot, or proposal alteration can
change inference or state-transition behavior. Current code checks checkpoint
provenance, verifies pinned public BPE download hashes and tensor structure,
validates strict proposal schemas, and has Anchor recheck state and
authorization before commit. Dynamic Patching validates the overlay payload
against its manifest digest and exact base identity, but this does not
authenticate the publisher. Its IndexedDB event journal is append-only through
the UI, not tamper-proof. A dedicated tamper-resistant operational audit store
is not implemented.

### Repudiation

Anchor records state transitions in its ledger, and inference returns a
structured audit record with digests. The inference library does not persist
that record. Dynamic Patching has a separate bounded local event journal; it is
not Anchor's Ledger, has no authenticated identity, and is subject to browser
profile changes or eviction. No host-level audit retention/export service or
production incident process is configured.

### Information Disclosure

Prompts and raw output may contain user-provided text. The inference
documentation prohibits logging either; the preview's request logger records
only method, path, and status. The evidence route does not persist prompts or
outputs. Benchmark history is separate from server logs: it remains in page
memory unless the user explicitly enables local IndexedDB history or downloads
JSON. Opted-in local history is unencrypted and accessible to same-origin code
and browser-profile users; users should not save sensitive prompts or device
notes. A size cap, duplicate-ID rejection, and delete control limit retention,
but do not provide confidentiality or a formal retention schedule. Do not
capture hidden chain-of-thought. No retrieval store or external inference
service is configured in this path. The workspace chat has no external
inference routing or telemetry. Its optional browser-speech feature is a
separate boundary and may send audio to a provider only after the owner
enables and starts it. Its chat transcript stays in current page memory; the
user-triggered metadata export excludes prompt and raw output text.

### Denial of Service

The local inference boundary has request, prompt, token, and context limits.
The browser comparison accepts one explicit user-triggered job at a time,
validates two files capped at one MiB each, limits context to 64 tokens and
generation to 16 tokens, and stops when cancelled or backgrounded. The
Benchmark Lab caps a request at 100 model pairs; longer device-stress and
recovery observations are manual-only and do not read hardware telemetry. Chat
shares the same worker and limits; a 512-byte prompt may still exceed the
token-context limit and is rejected without clearing the draft or unloading
the verified model.
The evidence preview serializes inference to one local request and applies a
30-second timeout; this is not production rate limiting or service-level
resource control. Keep the experimental routes inside the workspace preview.
Dynamic Patching limits packages to 8 KiB, payloads to 4 KiB, declared
additional memory to 16 KiB, eight stored package records, and 200 evidence
events. Its runtime patch can only lower the existing 16-token generation cap.

### Elevation of Privilege

The model cannot directly authorize or commit Anchor state, and the adapter
does not invoke external tools. A future tool integration could cross into
state-changing operations; require server-side authorization, explicit human
approval, least privilege, and a tested interrupt/rollback mechanism before
enabling it. The Dynamic Patching V0.1 checkbox is a local experiment control,
not ProofGate or owner authentication; it cannot alter Anchor authorization
policy or commit application state.

## Required Guarantees Before Deployment

- Keep inference private and local unless an external data flow is explicitly
  approved and documented.
- Reject invalid, incomplete, oversized, stale, or mismatched inputs instead of
  repairing them silently.
- Keep authorization independent of the model and revalidate immediately
  before state changes.
- Do not log prompts, raw outputs, credentials, or hidden reasoning traces.
- Keep benchmark-history persistence opt-in, local, append-only, bounded, and
  deletable; do not imply it is encrypted or owner-authenticated.
- Document an owner, retention policy, access controls, incident process, and
  deployment-specific risk assessment before enabling telemetry or persistent
  user prompts/outputs. The current user-selected model-file storage is limited
  to public CC0 model bytes.
