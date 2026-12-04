# Archon

Archon is an open-source language-model project; Anchor is the name for its mathematical foundation.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run test` — TypeScript suites, candidate validation, Python tests, and golden checks
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — tests + typecheck + all workspace package builds
- `pnpm --filter @workspace/archon-site run test:pwa` — run the active website preview's headless browser checks
- `pnpm --filter @workspace/archon-site run package:offline` — package the offline exercise after a website build
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- `python -m archon.validate_candidate` — validate the proposed 2B model count
- `python -m unittest discover -s archon/tests -v` — test the pilot pipeline
- `python -m archon.train --run-dir archon/runs/pilot` — run the CPU pilot
- In this Replit workspace, use `./.pythonlibs/bin/python` instead of `python`
  for those commands.

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Python 3.13 for the independent Archon training pilot; PyTorch is pinned in
  `archon/requirements.txt`
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `README.md` — project overview and current status
- `anchor/` — Anchor mathematics source of truth and future implementation
- `archon/` — model specification and future implementation
- `docs/` — project brief, math worksheet, and model card
- `AGENTS.md` — contributor governance, current evidence, and open controls
- `threat_model.md` — prototype assets, trust boundaries, and threat categories
- `ROADMAP.md` — staged specification and implementation work

## Architecture decisions

- The mathematical definition and the model implementation must remain distinct and traceable.
- Unspecified equations, architecture, data, and evaluation details must be marked as open rather than filled in by assumption.
- `AGENTS.md` is an operating record, not a legal or conformity attestation. Read it before changing model, data, inference, audit, or deployment behavior.

## Product

The project includes a small runnable BPE training pilot and a separate
54,096-parameter direct UTF-8 supervised evidence pilot. The evidence pilot
was measured across three CPU seeds on ten frozen synthetic pairs; it did not
meet its first-pass accuracy target. Its validation-selected checkpoint is
available only in the unpublished workspace preview. The BPE checkpoint
remains unchanged. Neither is a general-purpose model. Read
[`docs/utf8-byte-direction.md`](docs/utf8-byte-direction.md) and the
[first-device validation plan](docs/archon-first-device-validation.md) before
changing the representation or device-testing claims. No full-scale model,
general-purpose weights, or release checkpoint exists.

The unpublished website also has a manual browser-local comparison between
data-only F32 and experimental row-wise INT8 exports of the public BPE pilot.
Create the downloadable `.safetensors` files explicitly with
`./.pythonlibs/bin/python -m archon.export_public_bpe_bundles`; they are ignored
by Git and excluded from the service-worker cache. Read
[`docs/public-bpe-quantization-pilot.md`](docs/public-bpe-quantization-pilot.md)
for measured host results and limits. Do not claim physical-device timing,
battery life, thermal behavior, or energy savings.

The workspace preview is installable as a standalone web app. Its offline
service worker caches the app shell, not the model weights; visitors must save
and select the model files separately after each relaunch. Safari Home Screen
installation and physical-iPhone behavior remain unverified.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
