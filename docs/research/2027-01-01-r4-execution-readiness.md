# Archon LLM — January 1, 2027 execution-readiness report

**Disposition: BLOCKED; read-only inspection.** No training, inference, model load, held-out access, repository modification, or deployment. No project test was executed; previously recorded test outcomes are distinct from today's static/hash checks.

## Recovery
December 30 conversation records identify two outstanding experimental tasks: actual AMC-001 R4 paired inference and actual AMCA V1–V6 model results. The checkpoints also establish several outstanding engineering gates. R4 is not a new training run. R3's one-use exception is consumed.

## GitHub and Replit
- Repository: https://github.com/brogrizzly/archon-llm
- Main: 38a51d26dcec3cbfa877742920f907396b219396.
- R4 preparation: https://github.com/brogrizzly/archon-llm/commit/73a6ece7013ceb576a7ae7666f4544e677f91e9d
- Governance: https://github.com/brogrizzly/archon-llm/commit/fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1
- December 31 website checkpoint: 730f1381e194be7a1f6a5df79e327a80e5d055ee; not R4 authorization.
- At governance revision, 24 unique files listed by the AMCA, governance, and R3 manifests independently matched both SHA-256 and byte length, including proposal, frozen public overfit fixture, source/tests, R3 records and workflow gate. No private weight bytes accessed.
- Current Replit directory listings contain the R3 run and weights.pt plus sidecar, but not docs/research/artifacts/2026-12-30-amca-v01 or matching dated notes. This conflicts with earlier reported import; reconcile without losing private checkpoint.
- Replit sidecar reports 370,805 bytes and SHA-256 023255df5336a38529c9b1c8befc19a2d2f7191fbbb2f1eb9b2e3432c064ad96, matching the R4 proposal and R3 report. Listing and sidecar verified, not actual binary hash. Replit archon/requirements.txt pins torch==2.15.0; historical R3 environment reports Python 3.13.18, Torch 2.15.0+cpu, CPU FP32, single intra/inter-op threads and one CPU affinity. Current torch import readiness not proven.

## R3 evidence
90,560 parameters (not the 94,528-parameter public BPE pilot), seed 55, 500 updates, 96 attempted/80 completed inference calls; 16 generation errors at step 25. Strict 0/16 at every checkpoint; separator-inclusive 16/16 at 100, 250, 500. Final loss 0.0000028237518563400954 nats per supervised suffix label. Sampled worker-tree RSS 349,818,880 bytes (~333.61 MiB), 50 ms sampling; hard enforcement false, stop reason worker_tree_rss_unobservable, worker exit 0. Shared parent limit 8 GiB; not a dedicated 2 GiB hard limit. Energy null. No generalization claim.

## Frozen R4 contract
Proposal status proposed_unapproved_nonexecutable, execution_authorized=false, owner_approval=null, runtime_fingerprint=null, weights_verified_here=false. Seed 55 only; same final R3 weights, CPU FP32, greedy argmax, one thread, zero optimizer steps, eval/inference mode. Public frozen 16 overfit rows: eight recognition and eight addition. Fixture SHA-256 046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c; 3192 bytes.
A = [256, UTF8(prompt)], B = [256, UTF8(prompt), 32]; append exactly one ASCII space to the prompt; no answer or EOS in prefix. EOS 257. A/B paired in fixture order, 16+16 attempts, no retries; 64 token total context, 16 generated tokens incl EOS, generic 512-byte cap. Admission 1 + len(UTF8(prompt variant)) + 16 <= 64. A 232 prompt bytes/248 prefix tokens, B 248/264; max prefix 17/18 respectively. Proposed wall ceiling 600 s.
Strict E_i = 1 iff raw suffix is the independently recomputed canonical ASCII integer and EOS is present; rate sum(E_i)/16, no normalization. Paired pass requires A strict 0/16 AND A exact separator-inclusive EOS 16/16 AND B strict 16/16. B pass with discrepant A is not a clean causal result. Record raw text exact, arithmetic, format, EOS, errors, invalid UTF-8, separator diagnostic and paired changes; raw traces in memory only. No held-out/development reads, retry, weight updates or curriculum unlock.

## AMCA and governance
Historical 29/29 standard-library tests: V1 Admission 7; V2 Scoring 5; V3 R4 5; V4 Properties 3; V5 Abstention 5; V6 Resources and Seeds 4. All model-free. Governance 30/30 synthetic tests (Admission 4, Lifecycle 14, OutputPolicy 12), including reservation-before-observation, replay/identity refusal, exact pins, spoof rejection, errors counted, control discrepancy, no unlock. Mock schedule 32 reserved/settled, A 0/16 strict and 16/16 separator-inclusive, B 16/16 strict. Target-informed synthetic mock, not actual model results. Invariant N=S+U+V, U in {0,1}; no durable authority, production adapter, external execution or tamper-proof accounting.

## Exact five recorded blockers
1. trusted_owner_authentication_unavailable
2. evaluation_registration_and_data_scope_not_bound
3. aggregate_worker_tree_resource_containment_unavailable
4. r4_proposal_not_authorized
5. r4_trusted_execution_adapter_unavailable
The current Replit workflow_gate.py still declares those first three model-evaluation blockers. An editable approval record is not trusted authority. The proposal permits normal gate or separate explicit narrow, platform-compliant amendment; R3 exception does not apply. Neither is currently present.

## Next authorized preparation (not performed)
1. Reconcile GitHub AMCA/governance research artifacts into Replit with provenance; preserve R3 private weights and existing work.
2. Independently verify actual weight bytes/hash and runtime fingerprint (Python/Torch CPU FP32, eval/inference mode and threads), without fitting or opening held-out.
3. Build and review real prompt-only adapter; bind exact revision, artifact/data scope and separately trusted approval; use durable one-use reservation/settlement accounting and fixed denominators, no retries.
4. Prove dedicated aggregate worker-tree 2 GiB enforcement independently using model-free process-tree containment canaries; verify watchdog, resource visibility to exit, memory headroom, CPU configuration and fail-closed behaviors; do not confuse RSS sampling with hard ceiling.
5. Reproduce 29 and 30 model-free suites on intended execution revision and review all gates. Obtain separate authorization before R4. Execute only the 32 paired calls if every requirement clears. Then review evidence before separate real AMCA registration; do not unlock levels >2, replication/holdout or AMC-002. No 26,400-step continuation, stage-05 application or parameter scaling.

## Sources
- R4 preparation note: https://github.com/brogrizzly/archon-llm/blob/fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1/docs/research/2026-12-30-amca-v01-r4-preparation.md
- Governance note: https://github.com/brogrizzly/archon-llm/blob/fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1/docs/research/2026-12-30-amca-governance-reference.md
- Exact preflight: https://github.com/brogrizzly/archon-llm/blob/fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1/docs/research/artifacts/2026-12-30-amca-v01/governance-preflight.json
- Replit current workspace: https://replit.com/@Brogrizzly/Archon-LLM

