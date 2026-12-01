# Public pilot baseline · December 1, 2026

Replit tested revision `91d10d8a78783650a972ff550f6fc94ce5d24554` in an isolated checkout using the bundled CC0 smoke-test checkpoint and its byte-BPE tokenizer. The four public demo unit tests passed on CPU. The existing public golden inference test also passed in the workspace inspection.

Each of the 20 saved prompts was submitted independently with greedy decoding capped at 16 new tokens. IDs 1 through 20 all returned `PROMPT_TOO_LONG` before generation under the 64-token input context. There were zero completions to grade and zero runtime errors. Answer accuracy is undefined for this run.

The next preview check is a short prompt submitted from a phone-sized browser through the real service, compared with local inference using the same generation cap. See the [demo plan](../../docs/first-public-demo.md).
