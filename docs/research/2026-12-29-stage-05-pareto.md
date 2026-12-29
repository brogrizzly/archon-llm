# Stage 05 — Retention-Constrained Pareto Optimizer v0.1

Date: 2026-12-29. Status: synthetic reference implementation for review; no real model training or authorization. Extends PR #14 at 7e71f298cab4885c19c42d1b241ab0155c0093d4. Main, existing PRs and frozen artifacts are not changed.

## Mathematical policy

First establish a verified comparable experiment scope covering fixture, seed schedule, reference checkpoint, optimizer, data order, attempt budget and device/measurement protocol. A scope label is not proof; evidence must be independently verified upstream.

Let the feasible set be

$$\mathcal F = \{c : L_{\mathrm{prior}}(c)\leq L_{\mathrm{anchor}}+\epsilon,\quad A_{\mathrm{prior}}(c)\geq\alpha,\quad A_{\mathrm{abstain}}(c)\geq\beta,\quad C_{\mathrm{answerable}}(c)\geq\gamma,\quad A_{\mathrm{new}}(c)\geq\delta,\quad B(c)\leq\tau,\quad R_{\max}(c)\leq\rho,\quad E(c)\leq E_{\max},\quad M(c)\leq M_{\max}\}.$$

Only configured/meaningful numerical gates are active. The selector validates caller-supplied scalar values and fails closed when an active value is missing, but it does not certify uncertainty, authenticate receipts, validate provenance, or authorize execution; those checks remain upstream requirements. Here $R_{\max}(c)=\max_t \frac12\sum_iF_i(\theta_{t,i}-\theta_{t-1,i})^2$ is a caller-reported maximum per-update Fisher-weighted proxy, not a forgetting certificate. The toy regression fixture has no exact-answer, coverage, or abstention semantics; report these as unknown. Its registered retention ceiling is $0.16$, derived from the fixed anchor validation loss $0.0225$ plus registered slack $0.1375$, not tuned by the selector.

For complete telemetry use $f(c)=(L_{\mathrm{prior}},L_{\mathrm{new}},E,M)$; use a separate provisional 2D frontier for comparable loss-only evidence. In 4D unknown energy or memory excludes the candidate from that frontier; never replace missing telemetry with zero. Any active resource gate fails closed on unknown evidence even in 2D. Active resource constraints also require an exact caller-supplied resource-protocol scope match; the label itself is not proof of comparable measurement. Physical joules must have a documented measurement boundary [5].

$$a\prec b\iff \left(\forall i,\ f_i(a)\leq f_i(b)\right)\land\left(\exists j,\ f_j(a)< f_j(b)\right).$$

$$P=\{c\in\mathcal F:\nexists d\in\mathcal F,\ d\prec c\}.$$

Filter **before** dominance. An ineligible lower-loss candidate must never remove an eligible candidate. Deterministic policy selects minimum new-task loss on $P$, then prior loss, then energy and memory (only in 4D), then stable ID. No candidate means no proposal. This is finite candidate enumeration/selection, not implementation of NSGA-II, AUGMECON or a guarantee of global optimality. It does not autonomously adapt thresholds or train. Pareto non-dominance and constrained multiobjective selection are established prior art [1,2].

EWC [3] is a distinct mechanism:

$$\mathcal L=\mathcal L_{\mathrm{new}}+\frac{\lambda}{2}\sum_i F_i(\theta_i-\theta_i^*)^2.$$

The proposed parameter grid varies EWC strength lambda, an independently justified uncertainty budget tau, and Fisher proxy risk ceiling rho (not certified forgetting). First hold other settings fixed and run a bounded coarse synthetic grid; then compare multiple preregistered seeds and comparable attempted and accepted update counts. Do not choose a configuration by the same data later claimed as independent confirmation. Inspect retention, new loss, accepted/rejected changes, false abstentions and overhead, not just one favorable score. Include raw exact-answer accuracy on answerable prompts, appropriate abstention on insufficient-information prompts, and answerable coverage. Universal rejection must not count as competence: if the abstention gate is enabled, require positive coverage and positive new-task accuracy thresholds. This is informed by selective prediction/risk–coverage tradeoffs [4], not a claim of its statistical guarantees.

## Implementation and boundaries

- archon/stage05_pareto.py: pure finite-candidate selection; validate numerical values and thresholds, reject bool and nonfinite values, use explicit comparison and resource-protocol scopes, separate provisional 2D from complete 4D mode, filter all active gates before dominance, reject every duplicate ID, use stable tie ordering, and fail closed when active uncertainty or update-risk telemetry is missing.
- archon/tests/test_stage05_pareto.py: 14 focused synthetic test methods cover threshold/rate boundaries, malformed numbers, duplicate IDs, permutation stability, accepted-count strata, eligibility-before-dominance, abstention/coverage constraints, and 2D/4D separation. Verified with `./.pythonlibs/bin/python -m unittest archon.tests.test_stage05_pareto -v` (14 passed).
- `docs/research/artifacts/2026-12-29-stage05-pareto/selection-results.json` re-runs only the pure metadata selector over the existing four-arm JSON. It records an 18-cell review grid fixed before selector reanalysis, after the original outcomes already existed (not a prospective preregistration): 12 cells have candidate records but no selection (the 12-accepted arms fail the registered retention cap; the 7-accepted arms fail closed because per-update $R_{\max}$ is absent); six $\lambda=8$ cells have no run. The separately labeled provisional loss-plus-$\tau$ view selects C only within the matched seven-accepted cohort; C and D are nondominated there. This is not a complete-gate selection.
- No authentication or provenance validation, durable accounting, certified uncertainty, search execution, actual scoring, model inference/training, autonomous approval or deployment in this module. Its inputs must be authenticated and mathematically validated upstream before real use.
- The four-arm source records one seed (`20261229`), 12 attempts per arm, and accepted-count strata of 12 (A/B) and 7 (C/D). The selector keeps these cohorts separate. Losses are toy regression losses, not exact-answer accuracy; all energy, memory, accuracy, coverage, and abstention metrics remain unknown. The 4D frontier is unavailable.
- Previous PR #14: 19 + 14 focused tests and 217 protected hashes were reported at that checkpoint; this pass did not rerun those suites. Do not conflate the four-arm results with a global frontier or verified competence.
- No training, frozen data/weights, real inference, held-out evaluation, model export, database change, root workflows, dependency installation, merges, or publication. Use only isolated fixture tests and a separate branch/draft PR; preserve all prior evidence. No actual energy or model correctness results.

## References (verified bibliographic sources, retrieved for this addendum)

[1] Deb, K.; Pratap, A.; Agarwal, S.; Meyarivan, T. (2002). A fast and elitist multiobjective genetic algorithm: NSGA-II. IEEE Transactions on Evolutionary Computation 6(2), 182–197. https://doi.org/10.1109/4235.996017 . Institutional record: https://research.birmingham.ac.uk/en/publications/a-fast-and-elitist-multi-objective-genetic-algorithm-nsga-ii/ . Supports nondominated multiobjective selection, not a claim that Archon implements NSGA-II.

[2] Mavrotas, G. (2009). Effective implementation of the ε-constraint method in Multi-Objective Mathematical Programming problems. Applied Mathematics and Computation 213(2), 455–465. https://doi.org/10.1016/j.amc.2009.03.037 . Supports constrained Pareto selection as prior art; Archon's finite selector does not implement AUGMECON.

[3] Kirkpatrick, J., et al. (2017). Overcoming catastrophic forgetting in neural networks. PNAS 114(13), 3521–3526. https://doi.org/10.1073/pnas.1611835114 ; PubMed https://pubmed.ncbi.nlm.nih.gov/28292907/ . Supports EWC and selective protection of important prior-task parameters, not a guarantee for Archon.

[4] Geifman, Y.; El-Yaniv, R. (2017). Selective Classification for Deep Neural Networks. Advances in Neural Information Processing Systems 30. https://papers.nips.cc/paper/2017/hash/4a8423d5e91fda00bb7e46540e2b0cf1-Abstract.html . Supports the distinction between error and coverage when selective prediction abstains; does not validate Archon's abstention policy.

[5] Henderson, P.; Hu, J.; Romoff, J.; Brunskill, E.; Jurafsky, D.; Pineau, J. (2020). Towards the Systematic Reporting of the Energy and Carbon Footprints of Machine Learning. Journal of Machine Learning Research 21(248), 1–43. https://jmlr.org/papers/v21/20-312.html . Supports standardized energy reporting; null physical telemetry is not zero consumption.

Assimilate before you accumulate. Battery is truth.
