# 22 December 2026 — Battery Is Truth efficiency proposal

**Status:** Proposed measurement method; no new device or model measurements.

This update ports the public-facing parts of GitHub commits
`1918b279b8744768d1fa637ba418a5170555f2d4` and
`d31daab32827157c02d93eac2abb0e23e35c2edd` into the existing workspace. It
preserves the local improvements present at `060402c0b03250c354b3b4a839253fac94569d87`.
The fetched commits were not merged or cherry-picked. No push, deployment,
training, model inference, weight change, or calculator replacement occurred.

## Problem and hypothesis

Elapsed time and battery percentage do not tell us how much energy a system
needed to produce a correct answer. The proposed measurement hypothesis is:
among systems that meet the same pre-set answer-quality threshold, baseline-
adjusted joules per correct answer can compare their energy use more meaningfully
than total joules or speed alone. This proposal makes no claim that Archon
currently meets that threshold or uses less energy.

## Equations and units

Let `E_total` be the device energy during a task session, including retries,
measured in joules (J); `E_baseline` be energy during an equal-duration matched
session with no task; and `N_correct` be the number of distinct tasks solved
correctly under the pre-registered scoring rule.

```text
Joules per correct answer = (E_total − E_baseline) ÷ N_correct
```

Count each task once if it passes, regardless of retry count. If `N_correct` is
zero, the ratio is undefined. If the system misses the pre-set quality
threshold, report that failure instead of treating low energy as a win.

Compare Archon with a reference using:

```text
Energy gain (%) = 100 × (1 − Archon joules per correct answer
                          ÷ reference joules per correct answer)
```

A positive percentage means less energy per correct answer; a negative
percentage means more. Report the comparison as inconclusive when the reference
denominator is zero or measurement uncertainty obscures the difference.

For an illustrative electricity-only estimate:

```text
Electricity cost per correct answer =
  wall joules per correct answer ÷ 3,600,000 × price per kWh
```

This does not include device wear, distribution, operation, cloud-server energy,
or the full price of a paid API.

## Worked examples — synthetic, not measurements

Assume two imaginary phones must solve at least 8 of 10 tasks, and each has a
matched 20 J baseline:

- Reference: `(120 J − 20 J) ÷ 10 correct = 10 J per correct answer`.
- Archon: `(108 J − 20 J) ÷ 8 correct = 11 J per correct answer`.
- Gain: `100 × (1 − 11 ÷ 10) = −10%`.

Both meet the assumed quality threshold. Archon uses fewer total joules in this
synthetic example, but 10% more energy per correct answer.

For a separate illustrative cost example, one million correct answers at 36 J
each would use 36,000,000 J, or 10 kWh. At an assumed US$0.15/kWh, that is
US$1.50 in electricity. These are hypothetical values, not an Archon result.
Battery readings alone omit charging losses.

## Proposed fair-test conditions

Before testing, fix the task set, answer scorer, retry limit, quality threshold,
device, model/runtime version, loading boundary, and measurement procedure.
Measure a matched no-task baseline for the same duration and environmental
conditions. Count all retries in energy. Report accuracy and abstention
separately from energy, and repeat under declared quiet, everyday, and heavy
loads. Publish raw meter readings, uncertainty, controls, failures, and device
details. A phone-only reading does not include cloud infrastructure.

Potential comparisons include deterministic MathCore alone, the existing BPE
F32 path, native INT8 only if available, Archon with MathCore validation, and a
comparable cloud service where the task and measurement boundary allow a fair
comparison. These are future test candidates, not completed runs.

## Existing evidence and limits

The existing model download manifest reports 384,120 bytes for the F32 file and
108,472 bytes for the experimental INT8-stored file. The size difference is
`100 × (1 − 108472 ÷ 384120) = 71.8%` when rounded to one decimal place. This is
stored-file size only. The browser converts the experimental stored weights
back to F32 for computation. It does not establish lower runtime memory,
physical iPhone energy use, thermal behavior, or commercial savings.

Physical iPhone energy, battery, thermal, and electricity-cost measurements are
unknown. No training, weight change, or interactive/browser inference was run.
The required root regression suite did exercise the existing bounded demo
generation path on its synthetic prompt; it did not measure model accuracy or
change weights. Existing model weights, inference behavior, the local
calculator, and offline behavior were not changed.

## Changed files and source/build identity

Changed website sources:

- `artifacts/archon-site/src/App.tsx` — dated homepage update and Math link.
- `artifacts/archon-site/index.html` — equivalent static homepage fallback.
- `artifacts/archon-site/public/math/index.html` — proposed standard, formulas,
  examples, and jump-bar target.
- `artifacts/archon-site/scripts/test-release-static.mjs` — static-copy,
  formula, hypothetical-label, and unique-anchor regression checks.
- `artifacts/archon-site/scripts/test-theme-contrast-browser.mjs` — home
  announcement and JavaScript/no-JavaScript deep-link and mobile-overflow checks.

The workspace branch remains `main` at
`060402c0b03250c354b3b4a839253fac94569d87`. The fetched `origin/main` is
`d31daab32827157c02d93eac2abb0e23e35c2edd`; it remains separate from local
work. The final preview build reports identity `060402c0b032-dirty`, full source
commit `060402c0b03250c354b3b4a839253fac94569d87`, and
`workingTreeDirty: true`. No commit was created.

See
[`2026-12-22-battery-is-truth-efficiency-standard.sha256`](2026-12-22-battery-is-truth-efficiency-standard.sha256)
for hashes of changed sources, the built page and identity, and unchanged
downloaded model artifacts.

## Verification

- `pnpm --filter @workspace/archon-site run test` — passed all 15 site test
  scripts, including 34 AMC proposal assertions, 174 theme/accessibility
  assertions, and the static release contract. Other scripts report their own
  counts; no aggregate assertion count is emitted.
- `pnpm run test` — passed. The recursive workspace suites completed, candidate
  accounting validated, and Python reported 201 tests passed. No aggregate
  JavaScript assertion count is emitted.
- `pnpm --filter @workspace/archon-site run typecheck` — passed.
- `PORT=8081 BASE_PATH=/__mockup pnpm run build` — passed, including workspace
  tests, typechecks, and package builds.
- `PORT=22435 BASE_PATH=/ pnpm --filter @workspace/archon-site run build` —
  passed and rebuilt the preview.
- `ARCHON_PREVIEW_URL=http://127.0.0.1:22435 pnpm --filter @workspace/archon-site run test:theme-browser`
  — passed 2,070 WCAG AA text-pair samples, 72 route/viewport overflow checks,
  96 empty-heading checks, 48 no-JavaScript theme states, 16 mobile hit-area
  checks, 33 checkbox/radio label checks, 8 direct deep-link/disclosure checks,
  8 mobile-menu keyboard cycles, and 2 Labs skip-link activations.
- Browser viewport coverage includes 320, 375, 390, 430, 640, 768, 1280, and
  844 × 390 CSS-pixel states. Screenshots were inspected at 390 × 844 and
  1280 × 937 for Home and the Math deep link. The direct
  `/math/#efficiency-standard` target opens its collapsed ancestor with
  JavaScript enabled and disabled and has no horizontal overflow at 390 px.

One initial browser run failed because the expanded status card pushed the
primary local-demo action below the first 390 × 844 viewport. The action was
moved above the status card; the final browser run passed. The unconfigured
`pnpm run build` also stopped because the Mockup Sandbox requires `PORT` and
`BASE_PATH`; rerunning with its configured values passed. The build reports a
pre-existing large JavaScript-chunk warning and PyTorch's optional NumPy warning
(`numpy` is not installed); neither blocked the build.

These are workspace-preview and emulated-browser results, not physical iPhone,
VoiceOver, battery, thermal, or energy measurements. The PWA cold-start/offline
suite was not run in this pass.
