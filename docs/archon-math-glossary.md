# Archon math and model glossary

Each entry is one plain-English sentence; the evidence boundary belongs in the
epistemic ledger, not in an expanded definition.

- **Archon:** Archon is an early language-model project whose small browser pilot stores experimental row-wise INT8 weights but computes in floating point, so it is not a general-purpose model.
- **Anchor:** Anchor is Archon's proposed deterministic foundation and policy-binding layer, while its full execution formula remains incomplete.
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
- **Experimental quantized runtime:** Archon's browser pilot stores an experimental row-wise INT8 weight file but dequantizes its values for floating-point computation, so it is not genuine integer arithmetic.
- **G4LO:** G4LO is a separate bounded, local-first, human-governed design whose pinned source describes a six-field state surface and, separately, seven interface layers.
- **6+1 architecture:** The phrase “6+1 architecture” is not in the pinned G4LO sources reviewed; those sources separately describe six state fields and seven interface layers.
- **MathCore:** MathCore is G4LO's software validation layer for checking bounded proposals and recording decisions, not a guarantee of physical truth.
- **Ledger:** A Ledger is an append-only event or evidence history intended to support replay, while its name alone does not guarantee tamper-proof storage or true claims.
- **Triangle Doctrine:** The Triangle Doctrine says Probability proposes, MathCore validates, the Ledger remembers, a Human authorizes, and Reality has the last word.

See the [epistemic ledger](archon-epistemic-ledger.md) for what is verified,
source-reported, proposed, or still open.
