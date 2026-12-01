# Replit verification of the December 1 paired pilot

The 80-step byte-BPE CPU pilot was reproduced from the GitHub [0mmain source snapshot at [0m`ea77663adbda38503703f22137d9cd1302c0f681`. The 94,528-parameter model was evaluated on nine held-out entries (448 predicted targets), comparing random step-0 initialization with step 80.

| Aggregate metric | Step 0 | Step 80 |
| --- | ---: | ---: |
| Mean cross-entropy (nats/target) | 62.70132 | 4.46000 |
| Perplexity | 1.701527 × 10²⁷ | 86.48782 |

**Loss improvement:** 58.24132 nats per target (step-0 loss minus step-80 loss).

These are aggregate next-token scores for this held-out split, not a general language-capability benchmark. This note contains no corpus fingerprint, source text, per-entry results, archive, tokenizer, or checkpoint.
