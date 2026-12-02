# First public Archon demo

The first visitor opens the demo on a phone, enters a short prompt, and reads the tiny pilot's actual continuation or a clear error. Use the repository's [CC0 94,528-parameter smoke-test bundle](../archon/checkpoints/pilot-smoke-test/README.md). Its context holds 64 tokens including the beginning marker and space for the continuation. Keep private training runs outside the serving configuration and deployment bundle.

## Preview first

1. In the Replit preview, label the pilot and its limits next to the prompt. Provide a short example, a labeled text field, a submit button and an announced result or error. Explain empty generation and context exhaustion when they occur.
2. Send the request to read-only inference with the server-selected public model. Bound request size, generation length and concurrent CPU work. Provide a retryable busy response. Display generated text literally. Keep prompt contents and raw results out of application logs.
3. From the repository root run `python -m unittest archon.tests.test_public_demo -v` in the pilot environment. This exercises the bundled checkpoint, deterministic completion, context rejection, missing-file handling and presence of the 20 evaluation prompts.
4. Run the preview checks below and record the tested revision, public checkpoint digest, date, result and any open issue. Publish after the owner reviews preview evidence and chooses a launch time.

## Preview acceptance

| Check | Observable pass condition |
| --- | --- |
| Short prompt | Same prompt and generation cap yield the same text and finish reason as local inference from the public bundle. |
| Empty, oversized or over-context input | Clear error or field validation. A second valid request still works. |
| Unavailable checkpoint | Preview reports unavailability. Check with isolated configuration. |
| Concurrent submissions | Work stays within the configured limit. A queued or busy visitor receives feedback. |
| Phone and keyboard | At 390 CSS pixels the input, button and response fit horizontally. Keyboard focus stays visible. Loading and completion are announced. Record which device and assistive technology were actually tested. |
| Release contents | Check the deployment file list and configured model path. The public model is the only checkpoint shipped. |
| Read-only behavior | A prompt containing instructions to change state yields only model output. No tools, approvals or ledger writes are available to the visitor. |

## Capability baseline

Run [all 20 cases](../evals/podcast/prompts.jsonl) independently, supplying only each prompt. Use [the host keys](../evals/podcast/host-keys.md) after inference. For each ID record completed-correct, completed-incorrect, context-limited or runtime error. Separate an empty completion at the context boundary from a meaningful answer. Report counts summing to 20. The contract case uses the saved excerpt. The 20,000-word version requires its own fixture. Model scores describe this pilot's capabilities; UI and serving checks establish whether visitors can try it reliably.

If a preview check fails, keep the public link unadvertised and fix the failed check. After launch, disable public inference if the service serves the wrong model or cannot bound resource use.

### Short paired capability check

Run `python -m unittest archon.tests.test_short_prompts -v` to check the eight
held-out prompts against the bundled tokenizer and context budget. Then run
`python -m evals.short.run` with the pilot dependencies installed. Each prompt
runs independently with eight generation slots. The runner compares the entire
trimmed completion with the expected literal, preserving case. These pairs
probe missing information, corrected counts, percentages, and JSON booleans.
Report these scores separately from the original 20 podcast cases. A token-fit
pass establishes room for a reply. Capability scoring requires actual output.

The [evidence pilot directive and boundaries](evidence-pilot-directive.md) record the
eight-case baseline and define the next training experiment and held-out pass criterion.
