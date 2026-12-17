# 17 December 2026 — Support the Project homepage checkpoint

**Status:** Implemented in the workspace preview; not committed, pushed, or published.
**Scope:** Homepage sponsorship and strategic-partnership section only.

## Problem and hypothesis

The homepage did not have a dedicated place to explain how research sponsorship
and strategic partnerships relate to Archon's proposed, model-agnostic research
direction. The section now places the supplied copy after “Why Be Excited About
Archon?” and before the detailed current-research section.

**Hypothesis:** Presenting the proposed architecture in a semantic table beside
explicit evidence limits and links to existing research will make the
opportunity easier to inspect without implying completed third-party
integrations, a payment mechanism, or production capability. This communication
hypothesis was not separately tested with visitors.

## Copy, assumptions, and calculations

The supplied copy and terminology are present in the React homepage and both
no-JavaScript reading sources. The three architecture rows are:

| Layer | Role | Components / Targets |
| --- | --- | --- |
| Model Layer | Probabilistic proposal generation | Open-weight models (Qwen, Llama), Archon experimental models |
| Governance & Runtime Layer | Validation, authority, and accounting | G4LO, Anchor, MathCore, ProofGate, Ledger, resource budgets |
| Application Layer | Local execution environments | Edge apps, agentic systems, interactive simulations, offline workflows |

The table is explicitly marked as a proposed research architecture, not a claim
of completed third-party integrations. Adjacent notes say schema validation
checks structure rather than truth, MathCore checks specified contracts rather
than arbitrary truth, ledger audit/replay depends on implemented records,
resource and energy budgets require measurement, and cartridges/external model
integrations remain research targets until verified.

No equations, numerical examples, or unit conversions apply: this change is
static copy and a three-row by three-column table, not a computation or
measurement. There are no funding amounts, equity terms, payment controls, or
unverified contact details. The existing public GitHub repository is the only
project-source link used; it is not presented as a dedicated sponsorship
contact channel. The section says research sponsorship supports research and
validation, is not an equity solicitation, and that the website does not process
or accept payments.

## Reference and changed code paths

The reference is the existing homepage structure, accessibility preferences,
soft Commodore 64 palette, known page routes, and public repository link.

Changed paths:

- `artifacts/archon-site/src/App.tsx` — interactive homepage section and links
  to existing Evidence, Labs, Math, and public repository destinations.
- `artifacts/archon-site/src/index.css` — responsive C64 styling and keyboard-
  focusable horizontal table scrolling on narrow screens.
- `artifacts/archon-site/scripts/landing-page-template.html` — matching static
  reading section.
- `artifacts/archon-site/index.html` — matching Vite source fallback.
- `artifacts/archon-site/scripts/test-release-static.mjs` — copy, placement,
  table semantics, existing destinations, and no-payment-link checks across all
  three homepage sources.

The scrollable table has a caption, column and row headers, a named keyboard-
focusable region, and a visible mobile scroll hint. The table's responsive
minimum width avoids breaking words into narrow columns; mobile users can scroll
to read the remaining column. Existing routes and page navigation were not
changed.

## Verification

| Command or check | Result |
| --- | --- |
| `pnpm --filter @workspace/archon-site run test` | Passed: all 10 existing site test scripts, including the updated static-release contract. Reported checks include 68 mobile-bridge assertions, 17 benchmark-export checks, seven-locale learning/copy checks, ragged CPU fixture checks, and the no-JavaScript static contract. |
| `pnpm --filter @workspace/archon-site run typecheck` | Passed. |
| `pnpm --filter @workspace/archon-site run test:pwa` | Final run passed. The suite covered 16 route/viewport/JavaScript-state combinations across `/`, `/evidence/`, `/labs/`, and `/math/` at 390 px and 1440 px; it also completed the existing local-generation and offline-browser checks. |
| `git diff --check` | Passed. |
| Managed site build, offline package, and preview server | Passed; homepage and Evidence route returned HTTP 200 locally. |
| Visual review | Homepage section viewed at 390 × 844 and 1440 × 1000; the architecture table viewed at 390 × 844 with horizontal scrolling and evidence notes visible. |

An initial PWA run timed out at the existing “Launch” learning-journey focus
assertion. The final complete run passed without a change to that journey flow.
The build logs also contain existing environment warnings about NumPy
initialization and a JavaScript chunk larger than 500 kB; the build completed.
The browser suite reports software/browser results only. No physical iPhone,
partner integration, sponsorship inquiry, payment flow, or user comprehension
study was tested.

Expected behavior was copy parity in JavaScript and static readers, preserved
route links, and a readable mobile table. The release contract verified the
required copy and source ordering in all three readers; the PWA suite verified
the four existing routes, mobile/desktop widths, and JavaScript/no-JavaScript
navigation. The website contains no test-count or portfolio-metric claims.

## Checkpoint identity and integrity

- Branch: `main`
- HEAD: `e6a55ef1559cc11f154dec30aaa811f5046958d3`
- Working tree: dirty before and after this work; earlier uncommitted changes
  were preserved. This checkpoint has not been committed or pushed.
- Built identity: `e6a55ef1559c-dirty`
- Build time: `2026-12-17T15:48:56.900Z`
- Build source reports `workingTreeDirty: true`.
- Source and built-artifact SHA-256 values are in
  `docs/research/artifacts/2026-12-17-support-the-project-manifest.json`.
  That external manifest includes its own `selfHashOmitted: true` declaration
  and does not contain a self-hash.

No deployment or publication was performed.
