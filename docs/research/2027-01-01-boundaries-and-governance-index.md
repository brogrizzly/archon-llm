# January 1, 2027 — Boundaries & Governance: research index

**Disposition:** Documentation assimilation only. Real AMC-001 R4 and real AMCA V1–V6 remain pending. No training authorized.

## Latest research status

The original problem is the R3 strict gate (0/16, versus 16/16 separator-inclusive EOS diagnostic on its original frozen overfit examples). R4 tests the hypothesis that the separator boundary explains this discrepancy: Arm A original prefix, Arm B one appended ASCII space; 16 paired attempts each, same frozen weights, strict scorer, no retries. A clean registered paired result requires A strict 0/16, A diagnostic 16/16, B strict 16/16. No R4 model call has occurred as of the supplied January 1 reports. Generalization, energy, and actual model accuracy improvements are unmeasured.

Reported engineering evidence: 24/24 pinned artifacts verified; 95/95 model-free tests (29 + 30 + 26 + 10), and separate overlapping 18/18 transport reference reproduction. The early independent reproduction was 59/59 (29 + 30); do not sum overlapping suites. A 2 GiB configuration and zero swap were verified and a disposable 64 MiB synthetic cap was enforced; hardened worker isolation, trusted owner approval, and independent replay-resistant attempt authority remain outstanding.

The original R3 masked suffix implementation is now source-verified: ignore_index=-100; separator + answer + EOS; 48 supervised labels per batch. The follow-up changes the separator boundary (proposed answer+EOS labels), not the existence of masking. AMU-001 is a separate proposed investigation of Euclidean selective unlearning, not proven erasure. Do not alter Stage 05 or private G4LO.

## Records and precedence

- [R4 readiness — historical initial inspection](2027-01-01-r4-execution-readiness.md)
- [Infrastructure probe — historical pre-canary observations](2027-01-01-replit-infrastructure-probe.md)
- [Independent model-free reproduction](2027-01-01-amca-independent-reproduction.md)
- [Existing infrastructure reconciliation](2027-01-01-amca-r4-infrastructure-reconciliation.md)
- [Existing containment canary](2027-01-01-amca-cgroup-containment-canary.md)
- [Existing governance and containment record](2027-01-01-amca-r4-governance-and-containment.md)
- [Reference transport contract (synthetic only)](artifacts/2027-01-01-amca-r4/reference-transport-v1/README.md)
- [Post-R4 masked supervision proposal](2027-01-01-amc-001-post-r4-masked-supervision-v0.1.md)
- [R3 supervision verified addendum — resolves the parent proposal's open question](2027-01-01-amc-001-r3-supervision-verified-addendum.md)
- [AMU-001 Euclidean selective unlearning proposal](2027-01-01-amu-001-euclidean-selective-unlearning-v0.1.md)

Historical reports are archived without revising their original observations; subsequent records supersede their readiness facts. The two later Replit sprint commits e6c7ddeca725f96cdc75ef27e82b1aef6688eb0b and bc67da79c5239021a99f544de41de1db47693e81, and AMU-001 local commit a08c9842ccdd20f9f351d97182c273885420c0fd, were reported by the owner from Replit; their local implementation branches were not available as remote branches during this reconciliation. This checkpoint archives the exact available research documents and three supplied synthetic reference files, not an assimilation or verification of those unavailable commits' implementation trees. No claim that Replit's working tree or deployed website is synchronized.

## Provenance and verification

Base: GitHub research/amca-r4-reconciliation at e52b144f245ca53dc76a436f96b61ba662b395bd; main independently observed at 38a51d26dcec3cbfa877742920f907396b219396 before this checkpoint. Existing tracked source, governance, and research pins preserved. [Import manifest](artifacts/2027-01-01-research-assimilation/sha256-manifest.json) records SHA-256 and exact UTF-8 payload byte counts. The original library report bytes were reconstructed and hash-checked against the available saved records. Only text/archive files and synthetic reference source were added; no existing files edited. No test commands were run in this assimilation, including root build/test, model loading, inference, training, held-out access, or deployment. This is not an execution approval. Review later changes and compare exact artifact/branch identities before merging or website publication.

**Battery is truth. Assimilate before you accumulate.**
