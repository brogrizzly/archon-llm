# Archon positioning checkpoint — 5 December 2026

**Status:** Owner-approved canonical positioning and design intent. This document
does not claim that every component below is implemented or integrated.

## Canonical identity

Archon is local-first, human-governed agentic software designed to process
information, reason, propose actions, and operate within deterministic,
mathematically defined constraints. Its probabilistic language and reasoning
engine, **Archon LLM**, is one component, not the whole system.

**Public description:** Archon is agentic software built around the principle
that artificial intelligence should be inspectable, resource-aware,
mathematically constrained, and accountable to the human operating it.

This is the system's direction. Today's previews demonstrate small, bounded
prototypes; they are not a complete agent and do not autonomously carry out
consequential actions.

## Component roles and current boundaries

| Name | Intended role | Current status |
| --- | --- | --- |
| **Archon** | The complete local-first, human-governed agentic software system. | The system identity and design are approved; no complete Archon agent is implemented. |
| **Archon LLM** | The probabilistic language and reasoning engine within Archon. | Small BPE and direct UTF-8 pilots exist; neither is a general-purpose or release model. |
| **Anchor** | The deterministic computational foundation for explicit state and policy constraints. | Mathematical and software prototypes exist; the full execution formula and several meanings remain unresolved. |
| **MathCore** | Mathematical validation of calculations and constraints, separate from model predictions. | A design component; the current small calculation fixtures do not constitute a complete validation service. |
| **ProofGate** | Validation of proposed actions and enforcement of required authorization. | A design boundary, not an integrated production authorization service. |
| **Ledger** | Persistent, inspectable history of state changes and their provenance. | Prototype records have narrower purposes; the browser chat history is not the Anchor state Ledger. |
| **G4LO** | The foundational architecture and human-governed computational environment informing Archon. | Source-reviewed concepts and limited exercises exist. The six-field state description and seven interface layers are separate in the reviewed source, not a claimed “6+1” architecture. |
| **Morgan** | A prospective bounded creativity demonstration and interactive experimental environment for exploring Archon prototypes. | The website and workspace preview provide experiments; Morgan is a future goal, not a general creative agent or proof that the complete agent is implemented. |

The formula exercised on this site is one bounded, issue-specific mathematical
slice; it does not stand for the whole G4LO environment. The broader 4LO
repository is private and remains a separate project.
The owner’s shorthand—“a fancy calculator with trust issues and a ledger”—
emphasizes that claims are not truth, outputs are not proof, logs are not
reality, and state is not authority. Verification remains mandatory and the
human remains the “12th Gate.” This is a governance principle, not a claim
that every boundary is implemented; see the [G4LO trust-boundary note](g4lo-trust-boundary.md).

## What works today

- The website's short text-generation form sends a bounded request to a
  Replit-hosted handler using the public 94,528-parameter BPE pilot. It needs an
  internet connection, returns at most 16 generated tokens, and is not a
  general-purpose assistant.
- The workspace preview includes a browser-local comparison of the same public
  BPE pilot's F32 reference and experimental row-wise INT8 weight file. The
  browser dequantizes the INT8 values and computes in floating point; this is
  not genuine integer quantized computation.
- A separate direct UTF-8 evidence pilot was evaluated on ten frozen synthetic
  pairs across three seeds: 5/10, 2/10, and 3/10 complete pairs were correct.
  None met its 9/10 first-pass target; these scores are task-specific, not
  general language ability.
- The proposed 2,013,399,040-parameter configuration is unapproved and
  untrained. No full-scale or release checkpoint exists.
- The browser can run bounded math and inference exercises, but their output
  does not establish that a model answer is true, that the complete G4LO
  formula is resolved, or that a physical phone meets an energy budget.

## Development objectives

These are goals, not claims about the current model or website:

- local-first and offline-capable operation after installation;
- per-device work, memory, battery, and thermal budgets based on measurements;
- raw UTF-8 paths and research into smaller byte-oriented architectures;
- an independent model trained for genuinely quantized computation, not merely
  an INT8 storage file followed by floating-point dequantization;
- explicit state, provenance, and inspectable decision artifacts;
- multilingual accessibility and human authority over consequential actions.

BLT (Byte Latent Transformer) is a research candidate only; Archon does not
implement BLT. Any later comparison must be a measured research task and must
not be presented as an existing architecture.

## Website boundary: static reader and executable laboratory

The public-facing website is designed as two separate layers. The static reader
contains the explanation, equations, variable definitions, glossary, research
evidence, and limitations as semantic HTML, using MathML where appropriate.
These core materials must remain readable when JavaScript is disabled; a
`noscript` warning by itself is not sufficient. The executable laboratory
contains user-triggered inference, clipboard/voice functions, benchmarks,
MathCore/Vault/Ledger experiments, and local model runtime. These modules and
model weights load only when needed, and model weights require an explicit user
action. Offline use after installation must not silently fall back to a remote
service.

This separation is an architectural design goal and release gate, not a claim
that every runtime module is already independently bundled. The current
implementation and measurement record are tracked in
`docs/static-reading-layer-acceptance-gate.md`. Record measured transfer size,
JavaScript payload, first paint/startup, no-JavaScript readability, offline
behavior, phone layout, and accessibility for each review. Label browser
automation separately from physical-device results. Mathematical explanations
use the five-part format **Explain, Define, Calculate, Test, Disclose**.

## Governance and evidence boundary

Probability may propose; mathematical checks may validate; the Ledger may retain
inspectable evidence; and a human remains responsible for consequential
authorization. This is a design principle, not proof that all boundaries are
already integrated or that any implementation is tamper-proof.

Do not describe INT8 weight storage as quantized arithmetic, a browser test as
physical-device acceptance, or a candidate parameter count as a trained model.
Battery, thermal, and energy-per-token claims require direct measurements on
each target device. No physical iPhone validation is claimed by this checkpoint.
