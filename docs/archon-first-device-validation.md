# Archon first-device validation plan

**Status:** A seed-11 browser-local runtime and offline web-app shell are
implemented and were checked in headless Chromium. Physical iPhone installation,
runtime, and measurements have not been performed.

**Historical production audit:** On 4 December 2026 the public site identified
build `76fbdddbef74`; Chrome 155 verified pinned model downloads, app-shell
caching, explicit IndexedDB storage, offline relaunch, corrupted-file
rejection/recovery, and a simulated hidden-page worker stop. That result is not
the current release identity.

**7 December workspace status:** The release server and static guide routing
have been repaired and the workspace Chromium suite passes. The public site
still needs the new build published and independently rechecked. Physical iPhone
installation, runtime, VoiceOver, and measurements have not been performed.
See [`static-reading-layer-acceptance-gate.md`](static-reading-layer-acceptance-gate.md)
for the current workspace measurements and outstanding production/phone gates.

## First target

| Field | Current record |
| --- | --- |
| Device | iPhone 14 Plus |
| Storage capacity | 128 GB |
| OS version observed | iOS 27.0.1, from the owner-supplied About screenshot |
| Available storage | Not confirmed; record before installation |
| Available application memory | Not measured; measure during runtime tests |
| Battery health | Not recorded; record before sustained tests |

This is the first target because it is the owner's actual phone, not because
it represents a general minimum-device requirement. The device record is an
initial baseline, not evidence that any Archon checkpoint fits or runs on it.
Older iPads become secondary targets after the phone demonstration succeeds.

## Build priorities

1. Run a small, independently trained byte pilot locally. Use the fixed
   `archon-utf8-bytes-v1` codec and a separately identified checkpoint; do not
   convert or relabel a ByteBPE checkpoint as a byte-model checkpoint.
2. Keep inference on-device and usable offline after installation. Do not
   silently substitute cloud inference when local inference is unavailable.
3. Measure the small pilot first. Treat approximately 2B parameters with
   validated 4-bit weights as a scaling goal, not as the first device build
   or an assumed capability of this phone.
4. Keep inference optional, bounded, cancellable, and unable to authorize or
   commit Anchor changes on its own.

## Staged demonstration

### Current browser-only evidence

The built website shell cold-started offline in headless Chromium 155 at
390 × 844 CSS pixels. The seed-11 local bundle was reselected from the local
filesystem, and the module worker completed a real forward pass while browser
networking was disabled. The result was `unknown` for a prompt containing a
stated count of 12; it was wrong and does not demonstrate useful capability.
This is browser evidence only, not an iPhone Safari installation or native
application. The private seed-11 website path has no owner-login binding and
does not serve that private bundle; the user selects a local file.

Separately, the workspace preview has a public BPE G4LO exercise with a
downloadable F32 reference and experimental row-wise INT8 copy. Its host CPU
comparison is recorded in
[`public-bpe-quantization-pilot.md`](public-bpe-quantization-pilot.md). This
does not replace the seed-11 device plan and has not been tested on the owner's
iPhone.

### 1. Record the device baseline

Before installation, record available storage, OS version, battery health,
runtime version, and any available memory observations. Record unavailable
values as unavailable; do not infer them from total storage or battery
percentage.

### 2. Prove the local runtime

Install a build that can load the independently trained byte pilot and perform
real local inference on the iPhone. The current prototype is browser-based; the
approved model is not bundled into the website and must be selected from Files.
Verify airplane-mode inference after installation. Record the exact app build,
runtime/backend, checkpoint digest, codec version, and whether the run was
native or browser-based.

### 3. Measure bounded inference

The primary efficiency objective is to reduce measured energy consumed per
generated token. No numeric threshold has been set yet. For every result, record
the checkpoint, prompt set, context/output caps, tokenizer, runtime, device, and
how EOS is counted. The direct UTF-8 pilot's generated data tokens are byte IDs;
do not compare its raw energy-per-token number with a differently tokenized
model without stating that difference.

Use declared, reproducible prompts and bounded context/output sizes. Measure:

- Cold load time, time to first visible text, and full response time.
- Peak application memory and behavior under memory pressure.
- Cancellation latency and interface responsiveness while generating.
- Sustained performance over repeated runs, with charging and ambient
  conditions recorded; include thermal observations when available.
- Energy per generated token and per completed request, but only when measured
  with suitable instrumentation. Also record battery change over a declared
  interval; label estimates and unavailable measurements.
- Strict UTF-8 completion, output validity, and task results for the exact
  checkpoint and runtime.
- Offline use after installation and recovery from interruption or backgrounding.
- Clear failure behavior under resource exhaustion, with no silent cloud fallback.

Do not turn battery percentage into joules or call a battery percentage change
an energy-per-token measurement. Keep measured hardware energy separate from
Anchor's `e` coordinate.

### 4. Connect proposals to Anchor safely

Only after local inference works, connect strict UTF-8 JSON output to Anchor's
existing validation flow. Reject malformed, incomplete, oversized, or
schema-invalid output. Show model, validation, and approval status clearly.
Require an explicit trusted human approval for the exact validated proposal.
The model must have no automatic commit authority. No production policy or
authorizer is implied by this plan.

### 5. Verify one governed state change

In a test-only ledger, approve and commit exactly one test-note change, restart
the application, then verify that the committed state is recovered and its
record remains verifiable. Confirm that cancellation, invalid output,
resource-gate failure, or missing approval cannot create a commit.

## Website Home Screen acceptance after the release gate

These are physical-iPhone checks, not evidence supplied by the Chromium suite.
After the public production asset check passes:

1. Open the HTTPS site in Safari while online and use **Share → Add to Home
   Screen**. Launch the saved icon once online; wait for the app-shell status to
   say it is ready for offline launch.
2. Download both public model files from the exercise, select them in the page,
   opt in to saving them, and wait for the size and SHA-256 checks to pass.
   The app shell and model weights are separate storage steps.
3. Run the 3–4–5 example in the original and experimental model columns. Record
   each raw response and finish reason beside the independent geometry result;
   do not interpret repeated text as verified arithmetic.
4. Quit the Home Screen app, enable Airplane Mode, relaunch it, and repeat the
   example. Confirm no remote fallback, then test background/resume and
   cancellation. A return to the foreground must not restart a stopped job.
5. Record the exact phone/OS, browser build, site commit, model-file digests,
   available storage, battery baseline, and only the measurements actually
   exposed by iOS. Measure battery/thermal/energy independently; never infer
   energy per token from the file size or battery percentage.

If any model download, cache, offline load, or checksum check fails, stop and
record the observed failure before attempting inference. Do not claim an
installed offline model until both the shell and model files have been tested
on that phone.

The workspace chat dock adds separate iPhone checks for native paste and
keyboard dictation, VoiceOver, explicit copy, optional browser speech, and
draft-preserving cancellation. Follow
[`archon-iphone-chat-dock.md`](archon-iphone-chat-dock.md); its Chromium speech
test uses a mock and is not microphone or iOS evidence.

## HUD and accessibility requirements

- Readable text with adjustable size.
- Low-glare presentation and reduced motion.
- Screen-reader labels for controls and status.
- A visible cancel control during generation.
- Clear model, validation, and human-approval states.

These are interface requirements, not medical or retinal-safety claims. The
application cannot control physical display brightness.

## Device evidence and success gate

Maintain a device matrix with device/chip, OS, available memory when measurable,
runtime/backend, app build, checkpoint digest, codec version, quantization,
context positions, input/output byte limits, test conditions, and measured
results. Set per-device pass/fail budgets before testing and keep native and
browser results separate.

The first-device success condition is one complete, offline governed loop on
the iPhone: local inference, strict proposal validation, explicit human
approval, one test-note commit, and recovery after restart, with no cloud
inference, unauthorized change, or loss of committed state.

No such end-to-end run is currently claimed. If this phone exceeds a measured
resource budget, report the result and reduce model or context size. Do not
silently fall back to a remote service or claim that the 2B goal is supported.
