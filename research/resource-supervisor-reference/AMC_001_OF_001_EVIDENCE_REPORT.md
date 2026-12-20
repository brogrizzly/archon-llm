# Dec 20, 2026 — Resource Supervisor v0.1.1 (synthetic reference only)

This revised reference does not authorize AMC-001-OF-001, start real
training, or establish an aggregate hard memory cap. The attached pack's
registration is a fixture, not the canonical Archon registration or owner
approval. Retain the existing repository registration unchanged.

## Local verification
Ran `python -m unittest discover -s tests -v`: 16 tests passed, including
four new cases for real command denial, required-cgroup denial, disabled
address-space limit denial and non-finite time denial. These exercise
synthetic steps only; zero model optimizer updates or inference calls.
The suite tests local per-process virtual address-space limiting, not physical
memory, cgroup isolation, or Replit capacity. Memory, energy and thermal
measurements on a physical iPhone remain unknown.

## Changes
- Allow only bundled synthetic fixture worker invocations; deny real commands.
- Require RLIMIT_AS for fixtures; never claim aggregate physical hard cap.
- Refuse cgroup-required runs until an actual runtime is available, even if
  a capability probe suggests writable delegation.
- Reject invalid numeric budgets; retain terminal outcomes to prevent a
  normal same-registration relaunch or rollback of consumed steps on resume.
- Remove process-lifetime RSS fallback and avoid blocking stderr reads.
- Do not infer OOM solely from SIGKILL; distinguish sampled single-PID RSS.
- Group cleanup is best effort, not a security sandbox.

## Integration requirements (not yet implemented here)
The existing Archon runner must remain the execution authority. Do not copy
the synthetic fixture token or registration into production; owner approval
must be explicit and bound to the canonical frozen registration and limits.
Require a verified delegated isolated cgroup (or independently demonstrated
equivalent) before a real worker starts, with aggregate hard memory budget,
verified placement, accounting and descendant cleanup. If unavailable, block;
do not weaken the cap. Require trusted pre-step authorization and conservative
durable accounting of both consumed and reserved budgets, including crashes,
concurrent starts, failed steps and restarts. A checkpoint or stdout event
alone cannot establish consumed work or authorize a step. Retain the last
verified checkpoint, deny unsafe continuation and record honest evidence.

The reference deliberately does not implement authenticated approval, a
durable transactional ledger, kernel-enforced tree isolation, or a real
optimizer gate. Its ledger is append-only by convention, not tamper-evident;
its capability probe is observational, not proof of active enforcement.
The standalone fixture is not production-ready and is not a sandbox for
untrusted code. Preserve all existing models, privacy boundaries, accessibility,
seeds 77/88/99, final holdout and locked queues. No training or deployment is
authorized by this handoff.
