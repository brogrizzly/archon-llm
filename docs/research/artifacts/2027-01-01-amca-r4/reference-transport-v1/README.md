# R4 synthetic transport contract — January 1, 2027
This package is NOT an actual inference adapter, model loader, authorization mechanism, durable ledger or security sandbox. It is an independent executable reference for a cooperating synthetic callback plus 18 tests. All 18 passed in ChatGPT (Python 3.12.16; no torch distribution; no private weights accessed). The public overfit fixture and original AMCA/governance sources are pinned in repo commit fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1. No repository changes or model activity. The target-informed test oracle is only a synthetic canary. Do not report its outputs as model results.

Run with exact original reference files on repository root:
A="$PWD/docs/research/artifacts/2026-12-30-amca-v01"
AMCA_REFERENCE_DIR="$A" PYTHONPATH="$A:$PWD" PYTHONDONTWRITEBYTECODE=1 python -B /path/to/extracted/test_r4_mock_transport.py

Fresh 18/18 results (0.019 s, host-specific). Tests cover byte-preserving output, EOS placement, missing EOS, lengths, invalid control IDs, boolean/non-integer IDs, invalid UTF-8, ordinal binding, no partial IDs on error, 32-call pairing and prompt-only transport, errors count as misses, non-retry/malformed transport terminal, exception sanitization, blocked real gate and mutated proposal refusal. Unsettled reserved attempts are not refunded in the synthetic report; this is not independently durable authority.

## Real adapter implementation observations
Source at pinned fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1:
- archon/r3_seed55_trial.py line 709 saves model.state_dict() directly via torch.save, not the general manifest-complete checkpoint format. Do not use a public BPE checkpoint loader or assume the private .pt contains a model_config/model_state top-level wrapper. Recreate exactly the R3 codec and model_config (lines 801-814), and only after real gate authorizes model access use the appropriate safe tensor/state-dict loader (weights_only=True, CPU map location, no unsafe fallback), strict key/shape/dtype/finite/90,560 checks and verify bytes before/after. Runtime may have newer revision; inspect exact reviewed source. No model import/load performed in this checkpoint.
- archon/inference.py generate_text at lines 184-260 uses tokenizer.encode(prompt)[:-1] and greedy argmax with torch.inference_mode; on_step receives next_token and prefix BEFORE appending. Collect actual IDs, validate prefix against registered (256,*UTF8 exact bytes) and each growing prefix on real calls, preserve trailing ASCII space and returned EOS. Do not synthesize EOS from string or normalize. The function may raise INVALID_GENERATED_TEXT from stream decoding; incomplete/error must stay a scored miss, not be converted to valid EOS or silently repaired. Record sanitized fixed error metadata and do not retry. No raw generated output/logits/IDs persisted; per-row aggregate/pair metrics via original frozen scorer.
- The mock transport validates reply IDs strictly and uses already-existing governor to reserve/settle serially; callback receives only ordinal, prefix_ids, max_new_tokens. It has no real execution path. A real adapter must be integrated only behind the independently trusted gate and durable authoritative reservation; process isolation is not established by this prototype.

Source SHA-256:
r4_mock_transport.py a585ffebdd676ce8be3ab88e854e66c6a1926e0c1651cd85eb50358107988231
test_r4_mock_transport.py 1fa329b9afb26c9e8c9cd6d1b36f092b41a0ee4d8e68c3ecbf39eddb88a7f6a3
