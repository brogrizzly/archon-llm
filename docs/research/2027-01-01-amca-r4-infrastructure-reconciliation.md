# January 1, 2027 — AMCA R4 infrastructure reconciliation

**Status:** Research records recovered; containment gate unresolved; no R4 run.

## Scope and source identity

The website checkout was clean at `17013b24c37da1fd855cb1428118a5d53d0ac574`
on `site/2026-12-31-new-years-homepage`. A dedicated local branch,
`research/amca-r4-reconciliation`, was created from that exact commit. The
original website branch still points to the same commit. The R4 checkpoint is
`73a6ece7013ceb576a7ae7666f4544e677f91e9d`; the governance checkpoint is
`fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1`. Their shared base is
`38a51d26dcec3cbfa877742920f907396b219396`. Only the eleven missing AMCA
research documents and artifact files were imported. No website, model source,
or weight file was changed.

## Artifact integrity

The R4 manifest declares 15 entries, the governance manifest 12 entries, and
the R3 artifact manifest 6 entries. Across those manifests, 33 declarations
resolve to 24 unique paths with no conflicting duplicate pins. Each declared
path's byte length and SHA-256 matched its source checkpoint: R4 additions
against the R4 commit, R4 unchanged pins against its declared base, governance
additions against the governance commit, governance unchanged pins against
their declared parent, and R3 entries against the governance commit. No
manifest entry failed.

The two AMCA manifests omit their own self-hashes; their bytes are carried by
the pinned Git commits. The private R3 weights file was hashed without
deserialization or content display: 370,805 bytes,
`023255df5336a38529c9b1c8befc19a2d2f7191fbbb2f1eb9b2e3432c064ad96`, matching
the expected digest. The private weights remain outside the staged changes.

## Containment gate

A fresh read-only probe observed cgroup v2. The process was in
`/user.slice/shell.slice/shellexec-2f6af895-aba4-4b79-9685-2f0d27457a22.scope`.
That shell scope reported `memory.max=max`, `memory.swap.max=max`,
`cpu.max=max 100000`, and no `cpuset.cpus.effective` file. Its directory,
`memory.max`, and `cgroup.subtree_control` all returned `W_OK=false`.

The visible `/sys/fs/cgroup` ancestor reported `memory.max=8589934592`,
`memory.swap.max=8589934592`, and `cpu.max=400000 100000`. These are parent
limits, not an independently verified 2 GiB worker-tree boundary. Some ancestor
directories and control files returned `W_OK=true`; no write or cgroup
creation was attempted, so those permission observations do not establish
delegation. No isolated worker cgroup, disabled worker swap, one-thread worker,
or worker-tree peak accounting was verified.

Existing Task #74, “Enforce AMC memory limits across the full worker tree,”
remains pending and blocked by the task concurrency limit. This record does not
claim Replit can never provide isolation; the required delegated containment
has not been established in this workspace. Stop here until Task #74 verifies
an independently enforced 2 GiB aggregate worker-tree limit or reports the
platform blocker.

## Verification disposition

The pinned source records historical results of 29/29 AMCA tests and 30/30
governance tests. Those suites were **not run in this reproduction** because
the containment gate remains unresolved. The proposals and test sources remain
model-free by design, but their historical counts are not fresh results.

No tests, canaries, model imports or loads, inference, training, held-out reads,
weight changes, deployment, or GitHub writes occurred in this phase. R4 adapter
preparation and execution remain blocked; the registered R4 proposal remains
unapproved and nonexecutable. No test results or model-quality claims are
inferred from the historical records.

## Imported files

- `docs/research/2026-12-30-amca-governance-reference.md`
- `docs/research/2026-12-30-amca-v01-r4-preparation.md`
- `docs/research/artifacts/2026-12-30-amca-v01/amca_governance_reference.py`
- `docs/research/artifacts/2026-12-30-amca-v01/amca_v01_harness.py`
- `docs/research/artifacts/2026-12-30-amca-v01/governance-preflight.json`
- `docs/research/artifacts/2026-12-30-amca-v01/governance-sha256-manifest.json`
- `docs/research/artifacts/2026-12-30-amca-v01/preflight.json`
- `docs/research/artifacts/2026-12-30-amca-v01/r4-proposal.json`
- `docs/research/artifacts/2026-12-30-amca-v01/sha256-manifest.json`
- `docs/research/artifacts/2026-12-30-amca-v01/test_amca_governance_reference.py`
- `docs/research/artifacts/2026-12-30-amca-v01/test_amca_v01_harness.py`

## Review boundary

The final local review commit is identified by its enclosing Git commit object;
the commit cannot embed its own hash. The research branch has not been pushed,
merged, or published.
