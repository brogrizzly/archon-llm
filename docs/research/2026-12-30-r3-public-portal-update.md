# December 30 R3 results in the public portal

## Problem and hypothesis

The portal still described the fresh seed-55 R3 trial as unmeasured after the
trial had completed. The falsifiable presentation hypothesis was that a dated
summary, the owner-supplied infographic, and the scored values would make the
observed training/strict-score mismatch easier to inspect without calling it a
successful acceptance run.

## Verified source and interpretation

The source of truth is
[`2026-12-30-amc-001-r3-seed55.md`](2026-12-30-amc-001-r3-seed55.md) and its
adjacent registration, results, and SHA-256 manifest. R3 ran once on the frozen
16-example synthetic training fixture. At update 100 it produced 16/16 exact
answers only when the training separator space was included; the registered
strict bare-integer-plus-EOS score remained 0/16 at every scheduled check.
Therefore the frozen training-set strict acceptance gate failed. This says
nothing about transfer or generalization. Abstention was not tested.

The loss was

\[
L=-\frac{1}{48}\sum_{j \in \text{supervised suffix labels}}
\log p(y_j\mid x_{\le j}),
\]

measured in nats per supervised label. A full batch exposed 16 rows, contained
280 non-padding input tokens and 48 supervised suffix labels, and represented
264 UTF-8 text bytes excluding BOS/EOS. For 500 completed updates:

| Quantity | Calculation | Result |
|---|---:|---:|
| Row exposures | \(16\times500\) | 8,000 |
| Non-padding input tokens | \(280\times500\) | 140,000 |
| Supervised suffix labels | \(48\times500\) | 24,000 |
| Framed UTF-8 text bytes | \(264\times500\) | 132,000 |

These are exposure counts, not unique examples or inference-token counts.
There were 16 unique rows. R3 used 500/500 attempted updates and 96 generation
attempts, of which 80 returned; the 16 decode errors at update 25 remained
misses. The measured elapsed time was 24.475791984 seconds. The maximum sampled
worker-group RSS was 349,818,880 bytes (333.61 MiB), but an RSS sample was
unavailable at exit. Replit did not provide an independently enforced 2 GiB
aggregate cap. Energy and physical-device behavior remain unmeasured.

## Portal changes

- Added the December 30 result summary to Home, Research, and Evidence, plus the
  loss and exposure explanation to Math.
- Used the supplied 1536 × 1024 C64 infographic unchanged
  (`archon-december-30-r3-seed55.png`; SHA-256
  `04eef232373bb45805946060877d9541e10886b65945178098906b776d0756d9`).
- Localized the short summary, title, and image description in all seven
  existing locales. The detailed result table and formula remain English and
  carry explicit English language metadata.
- Kept the static/no-JavaScript reader on the same source component and data as
  the interactive page. The image text itself is English.
- Linked to the dated R3 evidence and Math guide. The page explicitly separates
  the leading-space diagnostic from the failed strict score and does not claim
  measured energy gains, generalization, or abstention.

## Final publication-preparation note

The shared Research and Evidence overview now states that the 0/16 strict R3
score and the separate 16/16 separator-inclusive training-format diagnostic are
different measures. It also says that R4 remains proposed and unexecuted. The
clarification uses the existing seven-locale copy and English static fallback;
the detailed R3 table, values, citations, infographic, and recorded limitations
are unchanged. This was a copy/readiness correction only: no new research ran,
no model or frozen artifact changed, and nothing was published.

## Verification

- `pnpm run typecheck` — passed.
- `pnpm run test` in `artifacts/archon-site` — passed the website-only static
  regression suite, including the seven-locale R4 status check, 22 R3
  page/locale renders, and four static equivalents.
- `pnpm run test:localization-browser` — passed 112 locale/route/viewport states,
  16 no-JavaScript route/viewport states, saved preferences, mobile navigation,
  and the no-model-request check.
- The configured website-only check passed typecheck, all static site tests,
  and the portal build. Vite emitted its existing import-attribute and large
  chunk advisories; the build completed successfully.
- The original uploaded infographic hash was checked in the static contract.
- The visual and source changes remain a local review checkpoint. No model,
  weights, research registration, database, or production deployment changed.

The exact portal commit and post-commit preview build identity are reported with
the Git checkpoint; the preview identity is not a production identity. This
preparation does not publish the site.
