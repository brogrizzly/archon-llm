# Research Review 001: sources and goals

**Status:** Curated research context and proposed goals, not experimental
results. This note records how the owner-supplied
[Morgan Software Company research review](works-cited.md) informs Archon's
existing research plan. No experiment, runtime change, or model-size increase
is authorized by this note.

## Research goals

1. **Reduce measured energy per generated token.** This is an ongoing design
   goal, not a result already demonstrated. Report energy per completed task as
   a separate user-outcome measure. Use suitable instrumentation and a stated
   energy unit; do not substitute battery percentage, file size, or model size
   for energy.
2. **Keep BPE as the scientific control.** Compare BPE F32, BPE INT8, direct
   UTF-8 F32, and direct UTF-8 INT8 on matched records, splits, seeds, and
   documented parameter and compute budgets. Do not conflate BPE tokens with
   UTF-8 bytes.
3. **Diagnose the direct-byte pilot by task family.** Preserve the historical
   seed 11, 22, and 33 scores and inspect exact outputs, finish reasons,
   context limits, copying, count ranges, missing values, and multilingual
   cases. Keep held-out data separate from checkpoint selection.
4. **Separate neural output from deterministic assistance.** Report neural-only
   results separately from any MathCore-assisted result. Model agreement is not
   correctness, and deterministic checks do not establish the unresolved full
   G4LO formula or its `Π` and numerator semantics.
5. **Distinguish smaller storage from cheaper computation.** Report compressed
   weight bytes, dequantized floating-point inference, and genuine quantized
   arithmetic as different conditions. Do not claim energy or speed gains from
   an INT8 file alone.
6. **Finish physical-device acceptance before the next research run.** The
   current [four-arm protocol](four-arm-byte-research-protocol.md) keeps the
   owner’s physical iPhone acceptance as a prerequisite and does not authorize
   scaling toward the proposed 2B model.

## Source map

The review draws on the following literature, now included in the
[MLA 9 Works Cited](works-cited.md):

- **Euclid, *Elements*, Book I, Proposition 47:** historical geometry
  background. This is not the source of the owner-supplied G4LO formula.
- **Sennrich, Haddow, and Birch:** BPE background and a reference point for
  subword-tokenized text.
- **Xue et al. (ByT5):** prior work on byte-to-byte language modeling.
- **Pagnoni et al. (BLT):** research on entropy-based variable-length byte
  patches.
- **Dettmers et al. (LLM.int8()):** quantized matrix multiplication and
  mixed-precision handling.

These sources motivate questions; they do not prove that a particular
architecture, quantization method, or runtime will work better for Archon.

## Evidence boundaries

- The four-arm comparison and task diagnosis are already proposals in the
  research protocol; they have not been run as a new experiment from this
  review.
- The review's approximate sequence-expansion and attention-cost discussion is
  theoretical and depends on the tokenizer and context assumptions. Record
  measured sequence lengths separately.
- Numerical claims about iPhone memory ceilings, power draw, thermal timing,
  browser-storage eviction, or battery effects are not Archon measurements and
  are not adopted as project facts here. Verify them from appropriate sources
  or measure them on the named device before making such claims.
- The existing browser INT8 comparison stores smaller weights but dequantizes
  them for floating-point inference. The project has not verified a genuine
  integer compute path or measured phone energy per token.
- The BPE and direct UTF-8 pilots remain narrow experiments, not general-purpose
  models. The proposed 2B architecture remains untrained and unapproved.

## Relationship to the roadmap

See [the roadmap's four-arm research sprint](../ROADMAP.md#next-research-sprint-four-controlled-arms)
and the [controlled research protocol](four-arm-byte-research-protocol.md).
Both retain physical iPhone acceptance as the gate before research
implementation.
