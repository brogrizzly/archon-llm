# Static reading and executable lab acceptance gate

**Status:** Permanent website architecture goal and release gate.
**Scope:** Archon website, workspace preview, and installed offline lab.

## Required boundary

The website has two layers with separate responsibilities:

1. **Static reader:** semantic HTML for the homepage, beginner explanation,
   equations, variable definitions, glossary, research evidence, sources, and
   limitations. MathML is used where it improves equation semantics. The core
   reading experience must work with JavaScript disabled; placing a warning in
   `<noscript>` while leaving the reader empty does not pass.
2. **Executable laboratory:** user-triggered inference, clipboard and optional
   voice functions, benchmarks, MathCore/Vault/Ledger experiments, and local
   model runtime. Load only the lab code a visitor needs. Model weights are
   separate downloads and must never be fetched before an explicit user action.

After a visitor explicitly installs the offline lab and selects model files,
the app must continue to work offline. It must not silently route prompts to a
hosted model or other remote service. The current hosted text demo is a separate
internet-dependent action.

This boundary is a design objective and acceptance gate. It does not claim that
all laboratory modules are already independently bundled, that every browser
supports offline use equally, or that physical-device behavior has been proven.

## Content and math requirements

- Keep the reader's brand and accessibility settings: the purple square A and
  `archon.` wordmark, C64 palette, high-contrast/red option, large text, keyboard
  access, reduced motion, and screen-reader semantics.
- Keep the beginner explanation before dense math and evidence. Use plain
  language first; make advanced detail collapsible rather than repeating
  qualifications throughout the page.
- Use five parts for substantive math cards: **Explain, Define, Calculate,
  Test, Disclose**.
- Define every symbol and unit, show worked values only when they follow from
  verified source semantics, and label established mathematics, software
  prototype results, hypotheses, and physical validation separately.
- Keep equations readable with large text and narrow viewports; an equation may
  scroll within its own labeled region, but the page itself must not clip or
  scroll horizontally.

## Required release measurements

For every website release review, capture and report:

| Measure | Required record |
| --- | --- |
| Initial transferred bytes | Bytes downloaded before user interaction; record raw transfer and compressed transfer when browser tooling exposes both. |
| Initial JavaScript | Total JavaScript bytes transferred before interaction, plus the entry bundle size. |
| First paint and startup | Browser/version, viewport, cold or warm cache, first-contentful-paint when available, and time until navigation/settings work. |
| Static reading | With scripts disabled, verify homepage explanation, glossary, equations, evidence, limitations, and source links remain present and keyboard reachable. |
| Lab loading | Show which chunks load on entry, scroll, explicit action, and model-file selection; confirm no weights load automatically. |
| Offline behavior | After installation/setup, test shell relaunch and a user-triggered local model run with network disabled; verify there is no remote fallback. |
| Mobile layout | At minimum, test 375, 390, and 430 CSS-pixel widths, zoom/large text, safe areas, no clipping, and non-overlapping controls. |
| Accessibility | Test keyboard order/focus, labels, result announcements, reduced motion, high contrast, and screen-reader behavior; identify browser automation versus VoiceOver/physical-device testing. |

Do not invent target values. Record a real baseline first, then propose budgets
with the owner using measured constraints. A report must say “not measured” or
“not available” rather than infer a physical result from browser automation.

## Current implementation and review record

The homepage includes a static HTML reading shell in the document root. The
running React app replaces that shell, while the separate `/math/` page remains
static HTML/MathML. Interactive hosted demo, offline setup, and device lab
components are loaded on demand as their section approaches or after a direct
anchor navigation. The data-only weights are still requested only after a
separate user action. These code-level boundaries require a production build
and browser-network check for each revision.

### Measurements for the 5 December 2026 workspace review

Captured against the rebuilt workspace preview in a fresh, temporary Chromium
profile: Chrome 155.0.8059.79, 390 × 844 CSS-pixel mobile viewport, normal
network conditions, no physical device. Network transfer values are Chromium's
`encodedDataLength`; they are local-preview measurements, not production CDN
or iPhone measurements.

| Check | Result | Evidence type |
| --- | --- | --- |
| Initial transferred bytes | 150,146 bytes across five completed requests before interaction. | Browser automation |
| Initial JavaScript payload | One entry script, 114,666 transferred bytes; Vite reports 358.50 kB raw / 114.27 kB gzip. No lab chunks or model weights were requested initially. | Build + browser automation |
| Other initial assets | HTML 9.61 kB raw / 3.33 kB gzip; CSS 121.38 kB / 21.24 kB gzip; local Bigfoot WebP 9.36 kB. Transfer total includes browser protocol overhead as reported by Chromium. | Build + browser automation |
| First paint/startup | In one run: First Contentful Paint 376 ms; DOMContentLoaded 279.4 ms; load 287.9 ms; React app-ready mark 804.5 ms. These are a single local-preview sample, not a performance guarantee. | Browser automation |
| No-JavaScript homepage | At 375 px with script execution disabled: semantic `main`, requested headline, apple-count explanation, 11 quick glossary entries, 71.8% file-size evidence, 2B untrained status, phone limitation, and math/README/Works Cited links were present; no horizontal overflow. | Browser automation |
| No-JavaScript math page | `/math/` loaded with zero scripts and zero linked stylesheets; 6 five-part math cards, 23 glossary entries, 9 MathML expressions, 9 named equation regions, and the evidence ledger were present. | Browser automation |
| Lab loading | Hosted demo and device lab were absent on initial view, then loaded after the visitor used the Run Archon link or reached lab sections. Separate build chunks: hosted demo 134.15 kB raw / 41.94 kB gzip, evidence 15.32 / 4.43, offline setup 17.35 / 5.11, device lab 166.03 / 46.53. Model weights were not requested until the user selected them. The device-lab module currently groups local chat/clipboard/voice and benchmark code together. | Build + browser automation |
| Offline behavior | Existing browser suite passed saved-model reload and local comparison/chat with network disabled, plus corrupt saved-model rejection and worker termination on simulated backgrounding. This is Chromium automation, not iPhone Safari validation. | Browser automation |
| Mobile layout | Homepage and static math had no horizontal overflow at 375, 390, or 430 px. Large-text homepage setting rendered at 18 px at 375 px; 200% browser page-scale and 200% math root-font tests had no horizontal overflow. The viewport declares `viewport-fit=cover`; header fallback top padding measured 7.2 px in Chromium. The emulator supplied no physical notch inset. | Browser automation |
| Accessibility | Browser checks passed keyboard navigation to Run Archon and Device Lab, accessibility settings, the high-contrast red `#ff8a80` token, keyboard-scrollable named equations, and reduced-motion chat presentation. | Browser automation |
| Physical device | iPhone Safari Home Screen install, VoiceOver, actual notch/safe-area insets, OS-level zoom, thermal behavior, battery/energy, and model-storage eviction were not tested. | Requires physical device |

The build also emits separate worker files for offline inference (14.26 kB)
and F32/INT8 comparison (21.86 kB). The device-lab chunk is still grouped: its
chat, clipboard, optional browser speech, benchmark, and math controls arrive
together when the visitor reaches that lab. A finer split inside the lab may
reduce later transfer further, but is not required for the initial static read.

Automated commands completed for this review:

- `pnpm run typecheck`
- `pnpm run test` — passing
- `pnpm --filter @workspace/archon-site run test:pwa` — passing
- `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build` — passing

The browser acceptance test exercised the actual hosted text request, local
F32/experimental-INT8 comparison, offline saved-file reload and inference,
background stop, corruption rejection, phone-width layouts, keyboard navigation,
and accessibility settings. It did not claim the model outputs were correct;
the public smoke-test model remains a tiny prototype.

### 7 December 2026 release-stabilization workspace check

This is a fresh workspace check, not a production audit. It ran against the
custom release server in a temporary Chromium profile. The browser reported
Chrome 155.0.8059.79 at a 390 × 844 CSS-pixel mobile viewport. The measured
build identity at test time was `0504d39594e7-working-tree`; it was a dirty
workspace build, not a publishable commit identifier.

| Check | Observed result | Evidence type |
| --- | --- | --- |
| Initial transfer | 515,994 bytes across four page-load resources before interaction in the final post-commit run. | Browser automation, local release server |
| Initial JavaScript | 371,634 bytes for the single entry script actually transferred. Vite reported 371.39 kB raw / 118.23 kB gzip; this local server transferred the uncompressed file. The hosted demo and device/lab chunks were not in the initial page requests. | Browser automation + build |
| First paint and startup | In the final post-commit run, First Contentful Paint was not captured; DOMContentLoaded was 239.2 ms, load 279.3 ms, and app-ready 758.9 ms. A preceding run captured FCP at 308 ms. These local samples are not budgets or guarantees. | Browser automation |
| Static homepage | Script execution disabled at 375 px: headline, plain-language example, quick glossary, evidence caveats, limitations, Math/README/Works Cited links, and Research/Evidence navigation remained available without horizontal overflow. | Browser automation |
| Static research and evidence | Direct `/research/` and `/evidence/` pages retained semantic reading content with script execution disabled. Seven proposed research rounds, the BLT-candidate correction, ten explicitly prospective applications, the 54,096-parameter failed pilot, model-size/host-agreement caveat, and phone-testing limits were visible. | Browser automation |
| Static math guide | Direct `/math/` and reload served the standalone page with JavaScript execution disabled: 9 five-part cards, 24 glossary entries, 12 MathML equations, no scripts or linked stylesheets. Width checks passed at 375, 390, and 430 px; the 200% root-text override reached 32 px with no page overflow. | Browser automation |
| HTTP release routes | `/math/` and `/math/index.html` returned the same guide; `/research/` and `/evidence/` returned their own static reader documents. `build-info.json` was JSON, the manifest used `application/manifest+json`, and missing model paths returned 404 rather than the HTML shell. | Built-server regression test |
| Public model binaries in workspace | F32: 384,120 bytes, SHA-256 `755414f9a49a9376c416ffe6e4a32401880f19bdcc8d0cca2d45b497ab561e69`. Experimental INT8 file: 108,472 bytes, SHA-256 `675e480e93bf7bfa3a00dd4b91d3cdbaa625e6e9acf26a96fee8017d0e9e6bdd`. Both matched the local build manifest. | Built-server regression test |
| Precache policy | The worker precaches 12 static reader/core files, build metadata, and the public model manifest. Lab chunks enter the cache only after the browser requests them; after this full lab run the cache held 27 first-party assets. Model weights are excluded. Inference still requires an explicit user action. | Build manifest + browser automation |
| Offline model test | After user-selected download and verification, a fresh offline tab in the same temporary Chromium profile ran the 3–4–5 exercise and local chat with no network. This is a tab relaunch, not a browser-process restart or an iPhone test. | Browser automation |
| Stored-weight recovery | A deliberately corrupted saved INT8 copy failed SHA-256, disabled comparison, and terminated the worker. Selecting the valid public files again restored the comparison. No weights were served from the app shell. | Browser automation |
| Storage persistence | The tested browser denied the `navigator.storage.persist()` request. IndexedDB files nevertheless survived the tested offline-tab relaunch and were reverified. Browser/OS eviction remains possible; a Files backup is still recommended. | Browser automation |
| Backgrounding and JSON exchange | A simulated hidden-page event stopped a model job and did not resume automatically. Dated benchmark JSON export/import validated in a fresh page; import did not upload data or carry forward the public-release consent checkbox. Test-only manual observations left battery/airplane-mode values unknown rather than inventing readings. | Browser automation |
| Output differences | The local 3-case validation exercise had one changed raw output in its small-displacement case. This is only a browser smoke-test difference; it is not accuracy evidence and does not replace the historical 19/20 host result. | Browser automation |
| Public production | Not rechecked after this workspace repair; no publish was performed. At the start of the 7 December work, production was behind the workspace and `/math/` returned the homepage. | Production parity still pending |
| Physical device | Safari Home Screen installation, full browser-process cold start, VoiceOver, real airplane mode, iOS suspension, storage eviction, physical latency, battery, and thermal observations remain untested. | Requires physical iPhone |

The 7 December suite therefore verifies the repaired workspace build only.
The production gate remains open until the reviewed commit is published and the
public URLs, manifest, downloads, build identity, and offline browser flow are
rechecked. Physical-device evidence remains a separate acceptance step and is
not implied by a successful deployment.

