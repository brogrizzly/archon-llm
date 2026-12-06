# Archon industry applications and strategy checkpoint — 6 December 2026

**Status:** Curiosity-driven open-source research strategy. This checkpoint is
not a commercial plan, feature backlog, sales target, or authorization to build
ten products.

## Mission and public description

> “The goal isn’t to make money though, the goal is to do something cool.”

Archon is an open-source research project, not a commercial venture. Its
priorities are original mathematics, experimentation, learning, accessibility,
ordinary hardware, transparent evidence, and enjoyment. Possible industry uses
are research outcomes to explore, not the mission.

The following is an optional public description, not an investor pitch or
performance claim:

> Archon is an open research initiative exploring how artificial intelligence
> can become smaller, more inspectable, mathematically accountable and capable
> of operating within explicit physical and human constraints.

Archon may complement large cloud models rather than compete with them. The
research question is which tasks, if any, are useful to handle on a constrained
local device, which benefit from cloud-scale reasoning, and what independent
checks and human authority each task needs. Local execution alone does not prove
privacy, safety, lower cost, or better energy use.

Every application and possible benefit below is prospective. None is an
established Archon capability, sales target, product commitment, customer
result, or validated industry use.

## Ten prospective applications

1. **AI coprocessor for local routine tasks.** Test whether a small local model
   can handle selected, bounded requests without needing a larger model for
   every step.
2. **Independent verification of structured outputs and mathematical claims.**
   Explore deterministic checks that compare a model's proposal with explicit
   schemas, calculations, or constraints; do not assume those checks establish
   general truth.
3. **Edge computing.** Measure whether processing near a sensor or data source
   is practical under its latency, memory, energy, and reliability limits.
4. **Private local assistants.** Investigate tasks that can run on a user's
   installed device; test data flows and retention rather than treating “local”
   as a privacy guarantee.
5. **Agent supervision with permissions and resource budgets.** Study how
   declared permissions, bounded work, interruption, and human approval could
   constrain proposals before consequential actions.
6. **Robotics language interpretation.** Test bounded interpretation of human
   language as input to a separate deterministic controller; language output
   must not directly replace real-time control or physical safety systems.
7. **Safety research.** Measure how systems handle false premises, missing
   information, uncertainty, and unsupported claims; passing a test set would
   not prove general safety.
8. **Education.** Use inspectable examples to teach the difference between a
   model proposal, a deterministic calculation, evidence, and a human decision.
9. **Distributed AI networks.** Explore local peers and optional cloud models
   with explicit provenance, resource limits, and trust boundaries.
10. **Game intelligence.** Study bounded, inspectable non-player-character or
    strategy behavior without implying that a game agent is currently available.

## Possible research outcomes and measurements

These are questions to measure, not a business case or benefits already
achieved:

| Potential benefit | Evidence to collect |
| --- | --- |
| Operating cost | Cost per successfully completed task, including device, energy, hosting, and model-serving costs. |
| Latency | Time to a usable result, reported with a stated workload and p50/p95 results. |
| Privacy | Which prompt and context bytes leave the device, which services receive them, and what is retained. |
| Auditability | Share of proposals with a complete, inspectable record of model, inputs, checks, source evidence, and authorization. |
| Interoperability | Pass rate for the same documented schema and validation rules across models and providers. |
| Offline resilience | Task completion and error rates with connectivity deliberately unavailable. |

Comparisons need a named device, model, workload, baseline, and measurement
method. Browser timing is not phone timing. A low-battery stress run is separate
from a controlled baseline; neither substitutes for measured energy per useful
task or per generated token. “Battery is truth” remains a measurement principle,
not a performance claim.

## Three optional future directions

These may remain independent project components or become optional future
opportunities. They are not commercial objectives or a commitment to launch
three products:

- **Archon LLM:** an experimental probabilistic language and reasoning engine.
  Its architecture remains open to measured comparison among BPE, BLT, direct
  bytes, and possible hybrids; none is a required doctrine.
- **Anchor:** a deterministic validation and constraint layer that could
  potentially be used with Archon LLM or other models. General cross-model
  integration is not established.
- **Archon Research Lab:** a possible environment for benchmarking, education,
  and inspection. Current website and workspace experiments are prototypes,
  not a finished lab product or a commitment to commercialize one.

## Conceptual integration, not a deployed architecture

Local and cloud models could both provide proposals under an explicitly chosen
policy. In the proposed division of responsibilities, **MathCore** checks
specified mathematics, **ProofGate** checks action permissions and required
authorization, **Watch** observes declared runtime or resource conditions,
**Ledger** keeps inspectable evidence, and a human authorizes consequential
actions. These names describe intended roles; they do not assert that the
components are integrated, complete, or tamper-proof. No cloud call should be
silent or an automatic fallback for an offline local run.

The demonstrations also have narrow boundaries:

- **Morgan** is a prospective bounded creativity demonstration and eventual
  research goal; the current Morgan environment does not prove a general
  creative agent.
- **G4LO** is a prospective human-authorized workflow demonstration; the
  current exercise covers a bounded calculation, not the complete workflow or
  resolved Anchor formula.
- **iPhone** is the first constrained hardware reference. Physical installation,
  inference, accessibility, battery, memory, and thermal acceptance remain
  pending.

### Morgan and G4LO future demonstrations

The owner’s G4LO trust framing is documented separately: claims are not truth,
outputs are not proof, logs are not reality, and state is not authority.
Verification remains mandatory, with the human as the “12th Gate.” See the
[G4LO trust-boundary note](g4lo-trust-boundary.md).

## Research guardrails

Use the seven-round testing roadmap as the evidence gate for claims about
runtime, quantization, device constraints, MathCore, language representation,
safety, and human experience. The rounds require reproducible criteria,
measured results, failures, cited evidence, and a dated checkpoint. They do not
turn this strategy note into a feature backlog.

The research exists to learn and make something interesting in the open; do not
rank the seven rounds by revenue, sales potential, or investor appeal.

Architecture remains a hypothesis: preserve the BPE baseline; evaluate direct
bytes and BLT dynamic byte patches as research candidates; and consider
G4LO-informed hybrids only as proposals. Compare training cost, memory, timing,
multilingual performance, and quantization compatibility before preferring a
path.

Do not use prospective industry applications or optional future directions to imply a trained 2B model,
genuine quantized computation, proven privacy or safety, physical-device
performance, customer adoption, or validated cost savings. The tiny pilot and
current browser exercises support only their recorded, narrow tests.
