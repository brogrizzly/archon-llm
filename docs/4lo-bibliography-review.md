# Curated Review of the 4LO Bibliography for Archon

**Reviewed:** 3 Dec. 2026  
**Source revision:** `brogrizzly/4lo` main at `62edfb6ad70897fa15ae87cec543641ba05eec18` (private repository; access required)

## Scope

The private 4LO repository's `BIBLIOGRAPHY.md` is its master bibliography.
`WORKS_CITED.md` and `CITATIONS.md` are deprecated redirect files. The master
list is much broader than artificial intelligence: it includes systems and
architecture, mathematics, information theory, human factors, energy and
thermodynamics, risk and stewardship, and cultural or technical references.

This is a curated reading map, not a complete audit of every citation and not
an independent verification of every claim in 4LO. The selected sources are
also not claims about what was included in Archon's training data.

## Sources that help explain AI and its context

| Source | Useful context for a beginner | What it does not establish |
| --- | --- | --- |
| Claude Shannon, “A Mathematical Theory of Communication” (1948) | A foundation for talking about information, communication, and uncertainty. | It is not the objective function of Archon's current pilot. |
| Norbert Wiener, *Cybernetics* (first published 1948) | Historical context for feedback and information moving through systems. | It is not a description of Transformer architecture. |
| Ian Goodfellow, Yoshua Bengio, and Aaron Courville, *Deep Learning* (2016) | An accessible technical reference for neural networks and deep learning. | It does not document Archon's implementation or prove its quality. |
| Ashish Vaswani et al., “Attention Is All You Need” (2017) | The Transformer paper, directly relevant to the architecture family used by modern language models. | It does not specify Archon's pilot architecture or explain the G4LO formula. |
| Gilbert Strang, *Linear Algebra and Learning from Data* (2019) | Connects linear algebra with data and machine learning. | It is not a derivation of the issue-specific G4LO expression. |
| Rolf Landauer, “Irreversibility and Heat Generation in the Computing Process” (1961) | Physical context for why computation has energy costs; useful background for Archon's energy-per-token design goal. | It does not give measured energy, battery life, or thermal performance for Archon on any device. |
| Euclid, *Elements*, Book I, Proposition 47 | A historical geometry source for the cited right-triangle proposition. | Euclid is not the source or author of the G4LO formula, modern AI, or Archon's model. |

Full MLA 9 entries and public links to the selected original works are in
[`works-cited.md`](works-cited.md). The source bibliography itself is private;
the selected books and papers are cited separately so readers can reach the
original works without access to 4LO.

## Keep the project scopes distinct

4LO is the broader existing project and repository. **G4LO is the foundational
architecture and human-governed computational environment**; the formula
mathematics reviewed in this Archon work is one issue-specific part of that
environment. The current Archon math exercise uses a bounded geometry fixture
to make one calculation testable; it does not stand in for the whole G4LO
environment or settle the formula's open terms.
The owner’s plain-language description and verification boundary are recorded
in the [G4LO trust-boundary note](g4lo-trust-boundary.md).

These references are background and attribution, not a claim that all listed
works support the G4LO expression, that the expression came from a historical
mathematician, or that any of these books and papers were model training data.
