# Archon iPhone chat dock and G4LO test module

**Status:** Implemented in the unpublished Archon workspace preview. Browser
acceptance is in `artifacts/archon-site/scripts/test-pwa-preview.mjs`.
Production was not changed, and physical iPhone acceptance is still open.

## What the preview does

The fixed **Open local chat** button opens a phone-sized prompt and transcript
panel. It is part of the existing Archon website, not a separate app. Before
running a prompt, the owner loads the two digest-verified public BPE files in
the G4LO math module. The chat then uses the existing local browser worker and
the experimental row-wise INT8 weight file. It does not call the Archon API or
fall back to a remote model.

The small 94,528-parameter model is only a pilot. The prompt limit is 512
UTF-8 bytes; the runtime separately enforces its 64-token context and maximum
16-token generation. A prompt can fit the byte limit and still exceed the
model context. The UI reports that error and preserves the draft. An empty or
invalid UTF-8 continuation is shown explicitly, and the finish reason is
separate from the raw output. EOS means generation stopped; it does not mean
the answer was checked.

The file stores row-wise INT8 weights, but the current browser implementation
dequantizes values for floating-point computation. This is smaller weight
storage, not genuine integer arithmetic. The checkpoint remains unchanged.

## Input, speech, copy, and privacy

- The prompt is a standard multiline `textarea`, so the browser's ordinary
  typing, paste, Unicode/IME, and iPhone keyboard-dictation behavior is not
  replaced by a custom input system. The app does not submit until the owner
  presses **RUN** (or uses Ctrl/Command+Enter).
- The separate **Allow browser speech recognition** checkbox is off by
  default. Browser speech recognition may send audio to the browser or its
  vendor and may not work offline. Archon does not store that audio. A 45-second
  watchdog, close/background cancellation, and stale-callback guard are used;
  recognized text goes into the editable prompt and is never auto-submitted.
  OS keyboard dictation is separate from this optional browser feature.
- **Copy** is an explicit action on each message. It tries the Clipboard API,
  then a selection-based browser fallback, and announces success or failure.
  There is no automatic copy.
- Prompt and response text exist in this page's memory only. **Export
  metadata** is a separate user action and excludes prompt, transcript, output,
  and G4LO coordinates. It contains the source or `unknown`, character count
  (Unicode code points), timestamp, outcome, online/offline hint, last copy
  outcome, timing/token counts, and model digest. The metadata list is bounded
  to 200 entries and is not persisted by this feature.
- This page-memory record is not Anchor's state Ledger and is not immutable,
  encrypted, owner-authenticated, or tamper-proof. It cannot authorize or
  commit any state change.

The bounded Day 27 follow-up adds a separate local proposal receipt and
idempotency layer. It persists digest/receipt metadata only, not prompt or
output text. Its maturity and privacy limits are documented in
[`archon-day27-mobile-bridge.md`](archon-day27-mobile-bridge.md); it is not an
Anchor Ledger or a ProofGate decision.

## G4LO and timing boundary

The existing G4LO module separately displays the real model's candidate beside
an independent 3–4–5 displacement fixture. The fixture has declared scales and
fixed coordinates. It tests one normalized six-coordinate denominator; it does
not establish the full G4LO formula. Pi and numerator semantics remain
unresolved. No `S` coordinates are invented. Chat answers are not fed into
MathCore or ProofGate and are not treated as proofs.

The existing Benchmark Lab remains opt-in and separate from chat. It offers
quick, paired comparison, validation, endurance, recovery, and device-stress
modes, plus idle, controlled, maximum-concurrent, and offline-stress profiles.
Browser timing and token counts are measured for each local run. Battery
percentage, brightness, music, temperature observations, and elapsed time are
manual owner entries, not hardware readings. No battery life, thermal result,
or energy-per-token figure is inferred from browser timing or file size.

## Browser acceptance coverage

Run:

```sh
pnpm --filter @workspace/archon-site run test
pnpm --filter @workspace/archon-site run test:pwa
pnpm run typecheck
```

The headless Chromium PWA suite selects and verifies the public model files,
performs actual worker inference online and after an offline relaunch, and
checks Unicode entry, keyboard access, focus return, 16px text, touch target
size, copy success/failure announcements, prompt/context errors, draft
preservation, metadata-only export, and clear. Its Web Speech class is a
test double: consent, final transcript handling, watchdog, and stale callbacks
are tested without recording or sending audio. The suite also simulates a
hidden-page event and confirms that the worker stops and does not auto-resume.
It does not prove iPhone Safari, microphone-provider, or OS behavior.
The website's locale selector still covers its existing translated site content;
the new chat panel itself is English-only in this increment.

## Physical iPhone acceptance still required

Follow the device baseline and safety rules in
[`archon-first-device-validation.md`](archon-first-device-validation.md).
On the owner's iPhone, verify Home Screen install, offline shell and saved
weights, local prompt/reply after Airplane Mode, native paste and keyboard
dictation, optional browser speech only after consent, VoiceOver labels and
focus, copy success, background interruption, relaunch without automatic
inference, and the G4LO example. Then record build and model hashes, phone/OS,
controlled and maximum-concurrent run conditions, manual start/end battery
percentage, thermal observations, and timing separately. Stop on overheating.
Do not call those hardware readings proven until measured on the phone.

No original G4LO goat artwork was present in the workspace when this change was
made, so no substitute goat image was created. Existing Morgan/Bigfoot branding
remains unchanged.
