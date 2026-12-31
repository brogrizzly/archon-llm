# Archon LLM Public Portal Functional Audit — 31 December 2026

## Scope and provenance

This was a website-only functional review on the existing Archon LLM workspace.
It changed no model weights, training registrations, fixtures, manifests,
authorization, private sources, or production deployment. The review ran on the
separate local branch `site/2026-12-31-functional-audit`, based on workspace
commit `831237e0d5fbe40dd1929f7bf38481daaa9a0a49`. The portal code checkpoint is
`4b695552433c5d8d0dc031c07069429973feafbf`; its clean preview build reported
`4b695552433c-clean` at `2026-12-31T15:38:31.525Z`. The audit record and
browser-test synchronization checks were subsequently updated in a follow-up
commit; no portal source changed after that preview build.

Production was checked independently at
`https://archon-llm.replit.app/build-info.json`: it remained
`b7c67260ca9d3665c92981e865cc2f6b30274711`, identity
`b7c67260ca9d-clean`, built `2026-12-30T22:23:02.706Z`. The production routes
returned HTTP 200, and a read-only capture of `/evidence/` showed the
sufficiency question and research-question section. The page also showed a
dismissible feedback sign-in prompt; no feedback was submitted. Production was
not interactively retested or modified, and was not republished. The repairs
below are in the workspace preview only.

The model asset verification in the portal build confirmed the existing public
inputs without exporting or changing them:

| Public input | Bytes | SHA-256 |
|---|---:|---|
| F32 reference bundle | 384,120 | `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69` |
| INT8-stored bundle | 108,472 | `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd` |
| Model manifest | — | `b6bc8dde8daf87f6f232bca9c6a62e057abfd88092af3f797ab3a7838ea4f8c1` |
| Source checkpoint | — | `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593` |
| Tokenizer | — | `46feaf6480e63edcba7af4e4659d9233334d5f7e37d982dd0ec056f730f3b137` |

## Reproduced issues and repairs

1. **Efficiency Lab readiness disagreed with the shared worker.** After the
   worker verified and loaded both public bundles, the session said they were
   ready while the Efficiency Lab still showed both digests as “not loaded”
   until a benchmark finished. The panel now reads the verified digest pair
   from the worker's readiness event. It returns to “not loaded” on worker
   replacement, failed loading, cancellation, stop, clear, or unmount. The
   preview test opened the Efficiency Lab after loading and checked both
   digest prefixes immediately, then checked the reset state after cancellation.

2. **Evidence fragment links could point into an unloaded, closed disclosure.**
   `#int4-research-checkpoint` existed as a link but was not focused or scrolled
   into view when the lazy explainer mounted; the target could remain far below
   the viewport inside a closed `<details>`. The explainer now opens enclosing
   disclosures and scrolls/focuses a matching deep-link target after mount.
   The preview passed direct `#int4-research-checkpoint` and `#int4-packing`
   checks. The generated no-JavaScript Evidence page also has targets for every
   in-page `href`.

3. **Learn glossary selection did not reliably focus the selected term.** A
   click could focus the link first, causing the prior guard to skip moving
   focus and scrolling to the glossary entry. Each selected term now requests a
   fresh focus/scroll operation, including repeat selections.

4. **The pinned bibliography revision widened the static Evidence page.** The
   40-character source revision was unbreakable in the provenance paragraph.
   The paragraph now permits wrapping at any character. The no-JavaScript
   mobile overflow check passed after the build; the cross-route browser matrix
   also found no page-level horizontal overflow.

These changes do not alter R3's scientific result: strict acceptance remains
**0/16** at all six checkpoints; the separate separator-inclusive training
diagnostic is **16/16** at update 100. Generalization and abstention were not
tested. R4 remains proposed and unexecuted. No training or held-out assessment
ran during this audit.

## Verification

The project’s website-only workflow completed successfully. It ran the Archon
site TypeScript check, static regression suite, and portal build. The static
checks included the seven-locale copy/localization contracts, the R3 content
contract, 47 bibliography citations, three pinned project records, the static
Math guide, and the existing evidence/release contracts. The portal build
verified the pinned public model assets, rebuilt static/no-JavaScript pages and
search index, and packaged the offline exercise; its ZIP integrity check passed
for 29 files (1,702,144 bytes). The build emitted existing Vite warnings about
classic scripts, runtime-resolved CSS, duplicate JSON import attributes, and a
large client chunk; none stopped the build.

Additional browser commands and results:

| Command | Result |
|---|---|
| `ARCHON_PREVIEW_URL=http://127.0.0.1:80 pnpm --filter @workspace/archon-site run test:pwa` | Passed. Seven routes at 390px and 1440px with JavaScript on and off (28 route/viewport states); landscape 844×390 had no overflow. |
| `ARCHON_PREVIEW_URL=http://127.0.0.1:80 pnpm --filter @workspace/archon-site run test:theme-browser` | Passed: 2,328 sampled WCAG AA text pairs; 72 route/viewport overflow checks; 96 empty-heading checks; 48 no-JavaScript theme states; 16 mobile access/footer targets; 33 checkbox/radio labels; 8 deep-link/disclosure checks; 8 mobile-menu keyboard cycles; persisted theme switching. |
| `ARCHON_PREVIEW_URL=http://127.0.0.1:80 pnpm --filter @workspace/archon-site run test:localization-browser` | Passed: 112 locale/route/viewport states, 20 no-JavaScript states, seven mobile-menu checks, and no model requests. |
| `ARCHON_PREVIEW_URL=http://127.0.0.1:80 node artifacts/archon-site/scripts/test-research-questions-browser.mjs` | Passed: two mobile/desktop Research & testing navigation clicks, seven interactive locales, six no-JavaScript deep links, 50 public sources, four research questions, no overflow, and no model requests. |
| `ARCHON_WEBGPU_PREVIEW_URL=http://127.0.0.1:80/labs/#webgpu-forward-lab pnpm --filter @workspace/archon-site run test:webgpu-browser` | Passed with WebGPU **unavailable**. No GPU dispatch occurred; the test reported the existing CPU path separately. Browser page errors: none. |

The theme browser exercised widths 320, 375, 390, 430, 640, 768, 1280, and
844×390 landscape. Evidence remains a long reading page: its measured initial
desktop height was 8,384px with JavaScript and 8,963px in the static fallback.
The old browser test's fixed 5,000px ceiling rejected the page's intended
research content, so that arbitrary ceiling was replaced with a finite-height
check; overflow, headings, focus, and navigation checks remain active.

The final PWA test passed against the clean preview build using only the existing
fixed public model assets and browser-local flows. It verified the home
generator and local chat, explicit saved-weight verification, offline relaunch,
Efficiency Lab cancellation, and benchmark history/export/recovery paths. The
offline Efficiency Lab completed its planned 15 pairs: strict complete
correctness was 0/15 for each bundle, EOS was 3/15 for each, and raw completion
text agreed in 15/15 pairs. Agreement is not correctness. The offline run made
zero inference network requests; the service worker did not automatically cache
model weights. A separately saved and verified pair worked offline. No raw
completion text was included in this report.

Benchmark Lab ran the Validation mode's three fixed pairs and exercised the
Endurance mode with its 100-run option selected, then paused, resumed, and
stopped after three saved records. Recovery checks covered loaded history,
corrupt saved-weight rejection, offline reload, and worker rollback. Quick and
Comparison modes were not separately run as Benchmark Lab presets; local
comparison was instead exercised through the One Triangle fixture and the
15-pair Efficiency Lab. Device-stress mode was not started. It has a 20-run
minimum and requires sustained repeated inference; no physical-device stress or
hardware-sensor claim was made.

The local chat test exercised a prompt that exceeded the model's 64-token
context while remaining inside the UTF-8 byte cap, then confirmed the draft was
preserved and clear removed page-memory content. An empty-send attempt and a
prompt beyond the 512-byte input cap were not tested in this pass. D001 exported
an empty/unknown measurement record only; it did not validate or measure actual
device observations.

Three earlier post-build PWA attempts exposed timing assumptions in the test
harness, not website failures: one asserted React's `aria-pressed` state before
the update had rendered; another used pointer activation for a learning stage
immediately after history navigation; and a third expected to observe a
transient loading label after a short model comparison had already completed.
The harness now waits for the rendered selection, activates that next learning
stage by keyboard, and accepts either the running state or the completed
comparison record. The final full PWA pass verified those paths.

The browser suite also checked the zero-denominator Math cases, Amdahl defaults,
D001 empty/unknown notebook export, ragged-versus-dense CPU scalar parity,
Stage 01–07 synthetic controls, Dynamic Patching approval/rollback, and One
Triangle's deterministic receipt, replay, rollback, and local model comparison.
The One Triangle authorization/replay/rollback state transitions used DOM
`.click()` events because CDP pointer coordinates intermittently selected an
adjacent control in the headless mobile viewport. That verifies event-handler
transitions, not physical touch behavior. The D001 flow recorded no battery,
time, energy, or device measurement.

In the WebGPU browser run, Chrome 159 returned no WebGPU adapter. CPU fallback
ran on the existing public bundles; the interface correctly reported no
pipeline compilation, GPU dispatch, parity result, or accuracy score. This is
not evidence of GPU execution, speedup, device support, or energy efficiency.
The headless Chromium process printed environment D-Bus/shared-image warnings;
it also printed browser-internal timing and unavailable on-device-model-service
warnings during the final PWA run. These were not page JavaScript exceptions;
the tested page-level error collectors were empty.

The infographic, public bundles, frozen research artifacts, and R3 evidence
were not modified. No AMC-001 training or held-out evaluation occurred. Existing
public BPE inference ran only inside the bounded browser smoke checks. The
rebuilt offline ZIP was 1,702,154 bytes, SHA-256
`90fd617892589fde1bee4c5f7c0c7e01c14d91fd566a2ea3d38e1d836fec8944`; its
integrity check passed for 29 files. There was no physical-device test, real
microphone permission, energy measurement, push, merge, or deployment.
