# Public pilot baseline · December 1, 2026

## Capability baseline

The public baseline was measured at revision
`91d10d8a78783650a972ff550f6fc94ce5d24554` with the bundled CC0 smoke-test
checkpoint and its byte-BPE tokenizer. Each of the 20 saved prompts was
submitted independently with greedy decoding capped at 16 new tokens. IDs 1
through 20 all returned `PROMPT_TOO_LONG` before generation under the 64-token
input context. There were zero completions to grade and zero runtime errors.
Answer accuracy is undefined for this run.

This is a context-limit result, not an answer-quality score. Do not describe it
as a manual training result; no private training materials were accessed.

## Unpublished workspace preview

The public demo plan, tests, prompt set, answer keys and measured baseline were
brought into this workspace from public GitHub main through
`c2306276a45806c035fb7a42f64d5a3f21eb6e5b`. The preview remains unpublished
and selects only `archon/checkpoints/pilot-smoke-test`.

- **Public demo tests:** `./.pythonlibs/bin/python -m unittest
  archon.tests.test_public_demo -v` — 4 passed.
- **Full workspace test suite:** `pnpm run test` — passed; 67 Python tests,
  Anchor and inference TypeScript suites passed, and the candidate parameter
  count validator reported the 2B candidate remains unapproved.
- **Workspace build:** `PORT=8081 BASE_PATH=/__mockup pnpm run build` — passed.
- **Phone-sized browser:** headless Chromium emulated at 390 × 844 CSS pixels,
  device scale factor 2. The short prompt `What does a pilot test?` returned
  the same text and finish reason as direct local inference. Both produced
  `ed ed ed ed ed ed ed ed ed ed ed ed ed ed ed ed ` with
  `max_new_tokens`; the checkpoint digest was
  `34284bbe7c879a88e3aedbf8da0b94b70411c2981dc7ceb05120df903f0dd593`.
  The form rejected an empty prompt, all controls stayed inside the viewport,
  the over-context error clearly said the prompt was not shortened, and the
  document had no horizontal overflow.
- **API limits:** empty and extra-field requests returned HTTP 400; prompts
  beyond the 64-token context returned HTTP 422 without truncation; prompts
  above 8 KB returned HTTP 413; a concurrent second request received HTTP 429
  with `Retry-After: 2`; a valid request succeeded afterward.
- **Privacy and scope:** preview queries used only the public bundled weights
  and synthetic prompts; unit tests use project-authored fixtures. Prompt text
  and model output are not logged or persisted by the preview route. No private
  archive, transcripts or checkpoints were read. No deployment was published.

## Remaining checks and limits

The 390-pixel browser emulation is not a physical iPhone test. VoiceOver,
keyboard/screen-reader behavior on iOS, offline compatibility, the deployment
file list and a production serving configuration remain unverified. The pilot
is still a 94,528-parameter pipeline checkpoint with a 64-token context and
repetitive, low-quality output; it is not a useful assistant or a release
model. See the [demo plan](../../docs/first-public-demo.md) for the full
acceptance checklist.
