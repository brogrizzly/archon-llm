# December 10, 2026 — Archon Consolidation and Site Repair

## Purpose and status

This checkpoint records the workspace changes and fresh checks from 10 December
2026. It does not represent a production release, a physical iPhone test, or an
independent third-party replication. The public production URL was inspected
read-only and was not changed.

## What changed in the workspace

- The homepage text demo now runs the existing 94,528-parameter BPE pilot in a
  browser worker. It uses the same public F32 reference and experimental
  row-wise INT8-stored bundle as the Device Lab. There is no canned response or
  remote-inference fallback.
- Model files are requested only after the visitor presses **Generate**.
  Pinned SHA-256 hashes, byte lengths, the manifest, and worker tensor shapes
  are checked before inference. Visitors can instead select both local bundle
  files. Saving verified bundles in browser storage is an explicit option;
  browser eviction remains possible and a backup is recommended.
- The user-facing result reports actual generated text, model digest, token
  count, finish reason, and browser-observed time. The runtime caveat says that
  INT8-stored weights are dequantized for floating-point computation. This is
  not native INT8 arithmetic, an accuracy result, or a physical-device result.
- Generation is bounded to 512 UTF-8 prompt bytes, a 64-token context, 16
  generated tokens, and a 15-second generation timeout. The worker is stopped
  when the page is backgrounded or hidden and does not auto-resume.
- The public home no longer offers the unavailable workspace-only direct UTF-8
  runner. It preserves those historical outcomes: 54,096 parameters; seeds
  11/22/33 scored 5/10, 2/10, and 3/10 against the 9/10 target; all three
  failed. The public page links to the recorded results and hypotheses rather
  than implying the weights are available.
- The site retains the BPE pilot's historical 71.8% file-size reduction,
  19/20 original and 77/100 expanded raw-output agreement, explicitly not
  accuracy; the 2B model remains counted but untrained; Anchor semantics remain
  unresolved; and lower energy remains a hypothesis.
- The staged implementation roadmap is now rendered on the interactive
  Research page and its static Evidence/Research readers. It labels partial,
  proposed, and physically pending stages without changing the underlying
  experiments. Morgan Field Notes now precedes the footer rather than appearing
  after it. Shared static math retains its accessible, no-JavaScript equation
  reader and controls.

## Fresh workspace verification

### Actual browser inference and downloads

Headless Chromium 155.0.8059.79 loaded the local preview, then ran the actual
model after the Generate action. For the default prompt `A small language
model`, the pilot returned:

```text
 ocalalalalalalalalalalalalal
```

It generated 16 tokens. The first logged browser run observed 72.8 ms; a later
rerun observed 60.2 ms. This variation is recorded as a browser observation,
not a performance benchmark. The repetitive text demonstrates model execution,
not useful output or correctness.

The final browser-suite rerun then launched the homepage with
`navigator.onLine === false`. It loaded the saved model identity (quantized
digest prefix `675e480e93bf`), returned nonempty generated text, and showed no
fallback error. The observed text matched the online run in this execution;
the automated assertion requires nonempty output and the verified model
identity, not deterministic equality across runs.

The same browser suite verified:

- all four reader routes at 390 px and 1440 px, with JavaScript enabled and
  disabled;
- home layout checks at 375, 390, and 430 px;
- verified public model loading, the dequantized-F32 caveat, explicit consent to
  keep files, offline shell reload, corrupt stored-weight rejection, and
  recovery by selecting valid files;
- a simulated page-hidden stop, with no automatic resume;
- direct `/math/`, `/evidence/`, `/labs/`, and `/` loading;
- model files returned as `application/octet-stream`: F32 384,120 bytes and
  row-wise INT8 108,472 bytes;
- the PWA shell remained cached separately from model files; model files were
  stored in IndexedDB only after the user-selected action.

This is automated Chromium evidence. It does not test iPhone Safari, physical
storage eviction, VoiceOver, battery, thermal behavior, or actual energy.

### Build and regression checks

The release-specific website build used `PORT=22435 BASE_PATH=/` and completed.
The largest initial JavaScript asset was 498.45 kB (154.04 kB gzip). A prior
workspace build log recorded a 515.70 kB entry chunk and Vite's >500 kB warning.
The final root build, with the workspace's configured `PORT=8081
BASE_PATH=/__mockup`, produced a 498.53 kB entry chunk (154.07 kB gzip), with no
size warning. The release and root builds now differ by 0.08 kB, but the
JavaScript entry remains close to the warning threshold and should be monitored.

The final root regression command passed: 21 Anchor-core tests, 122
Archon-inference tests, 82 Python tests, plus the site's static math, seven-
language journey, metadata export, and release-content checks. The full root
typecheck passed. The root build (which reruns tests and typechecks before
building workspace packages) also passed.

The release-routing suite passed direct route/reload, cache manifest, build
identity, manifest MIME, exact model byte/hash, and missing-model checks. The PWA
browser suite passed after the Morgan placement assertion was corrected
to verify the section precedes the footer. It exercised actual model generation
and offline reload as described above, plus responsive-route checks.

The initial PWA attempt used a preview URL that did not match the site's build
base path and timed out before JavaScript hydration. A second suite assertion
also still expected Morgan to be the root's last element after the section had
been moved before the footer. Both were test-environment/expectation issues;
the correct release build was restored and the complete PWA suite then passed.

## Production audit and release boundary

On 10 December 2026, public
`https://archon-llm.replit.app/build-info.json` reported commit
`70f4336f5c16`. Public
`POST /api/archon/demo` returned HTTP 503:

```json
{"code":"INFERENCE_UNAVAILABLE","message":"The configured local Python inference process could not start."}
```

The workspace API returned HTTP 200 with actual pilot output during the local
check (health endpoint 200; inference endpoint 200), but the production Python
startup failure's root cause was not established. This points to a deployment
environment difference but does not identify its cause. The browser-local
homepage path is a fallback, not a repair to that deployed process. Production
still serves the older site and does not include this workspace change until a
reviewed, authorized publication.

The full root regression suite, typecheck, and build have now passed for the
workspace changes. GitHub synchronization and production publication are
separate steps; this checkpoint does not authorize a production release.

## Required before production release

1. Run the complete root tests and typecheck after the final edits. Resolve any
   failures and review the diff for generated or private files.
2. Investigate the 498.45 kB versus 515.70 kB bundle-size discrepancy and make
   sure release metadata and generated files match the exact production build.
3. Confirm whether the Python endpoint should be repaired or removed from the
   production-facing path; do not call it healthy while it returns 503.
4. Review and synchronize the tested workspace changes with GitHub without
   force-pushing or overwriting concurrent commits.
5. Obtain explicit authorization before production publication. Recheck the
   actual public routes, binary downloads, generated model output, and build
   identity after any authorized release.
6. Complete the physical iPhone acceptance protocol, including Safari
   installation, airplane-mode cold relaunch, model-file recovery, timing,
   battery percentage observations, thermal observations, touch and keyboard
   access, and VoiceOver. Mark measurements unknown until actually collected.
7. Keep independent clean-environment reproduction and third-party replication
   status separate; third-party replication remains pending.

## Preserved research limits

No 2B model was trained. The direct UTF-8 pilot's failure cause remains unknown.
The BPE agreement numbers are raw-output agreement, not accuracy. The browser's
INT8 bundle is stored compressed weights with floating-point computation after
dequantization. No public production inference success, physical iPhone result,
native INT8 result, lower-energy result, or resolved Anchor semantics is claimed.
