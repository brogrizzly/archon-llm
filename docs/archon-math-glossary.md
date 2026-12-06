# Archon system, math, and model glossary

Each entry is one plain-English sentence; the evidence boundary belongs in the
epistemic ledger, not in an expanded definition.

- **Archon:** Archon is local-first, human-governed agentic software designed to process information, reason, and propose actions within deterministic mathematical constraints, and the complete system remains in development.
- **Archon LLM:** Archon LLM is the probabilistic language and reasoning engine within the broader Archon design, while the available models are small pilots rather than general-purpose systems.
- **Anchor:** Anchor is the deterministic computational foundation intended to define state and policy constraints, while its full execution formula remains incomplete.
- **Model:** A model is a parameterized computation that maps supplied context to scores or generated output.
- **Training:** Training adjusts model parameters from examples using a stated objective and update procedure.
- **Prompt:** A prompt is the text and context supplied to a model before inference.
- **Inference:** Inference is running a loaded model to calculate scores or generate output.
- **Checkpoint:** A checkpoint is a saved model state and the configuration needed to reload it, not proof that it is approved or useful.
- **Seed:** A seed is a starting value for pseudo-random choices that supports repeatable experiments but does not guarantee identical results across all software and hardware.
- **Held-out test pair:** A held-out test pair is one prompt and expected answer kept out of training and validation for final task-specific scoring.
- **Token:** A token is a model-specific encoded unit, so its count is not the same as characters or bytes.
- **UTF-8 byte:** A UTF-8 byte is one 8-bit part of a text encoding, and a single visible character may use multiple bytes.
- **EOS:** EOS is an end-of-sequence marker showing that generation stopped, not that the answer is correct.
- **Experimental quantized runtime:** The current browser pilot stores experimental row-wise INT8 weights but dequantizes their values for floating-point computation, so it does not perform genuine integer arithmetic.
- **Independent quantized model:** An independently trained model using genuinely quantized computation is a development objective, not an implemented Archon model.
- **G4LO:** G4LO is the foundational architecture and human-governed computational environment; the owner’s shorthand calls it “a fancy calculator with trust issues and a ledger,” where claims are not truth, outputs are not proof, logs are not reality, state is not authority, verification is mandatory, and the human is the “12th Gate.”
- **6+1 architecture:** The phrase “6+1 architecture” is not in the pinned G4LO sources reviewed; those sources separately describe six state fields and seven interface layers.
- **MathCore:** MathCore is the mathematical-validation layer intended to check calculations and constraints independently of language-model predictions.
- **ProofGate:** ProofGate is the action-validation and authorization layer intended to enforce the required human approval boundary.
- **Ledger:** Ledger is the persistent, inspectable history intended to record state changes and their provenance, and browser chat history is not this state Ledger.
- **Morgan:** Morgan is a prospective bounded creativity demonstration and interactive experimental environment, not a general creative agent or evidence that the complete agent is implemented.
- **BLT:** BLT (Byte Latent Transformer) is a research candidate for byte-level modeling and is not implemented in Archon.
- **Triangle Doctrine:** The Triangle Doctrine says Probability proposes, MathCore validates, the Ledger remembers, a Human authorizes as the “12th Gate,” and Reality has the last word.
- **Battery is Truth — Resource Budget:** The proposed vector B=(E,M,T,S,H) keeps energy, peak memory, time, storage, and heat as separate resource quantities rather than a summed score.

See the [epistemic ledger](archon-epistemic-ledger.md) for what is verified,
source-reported, proposed, or still open.
See the [G4LO trust boundary](g4lo-trust-boundary.md) for qualifications and
evidence limits.
