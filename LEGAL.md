# Archon — Research scope, privacy boundaries and license

Updated 2026-12-24 · Morgan Software Company project name; no assertion of legal formation.

Archon is an experimental, curiosity-driven local-first research project. Neither its pilot models nor Anchor are certified safety systems or approved general-purpose inference products. Probabilistic outputs are proposals; deterministic checks validate only their defined scope, and humans retain authorization. Do not rely on model outputs for medical, legal, financial or safety-critical decisions.

“Quantum Needle of Edge AI” is a research metaphor for precision and useful capability within resource constraints. It does not claim quantum hardware, quantum algorithms, quantum advantage, or a completed product capability.

## Data and privacy boundaries

- Local model files can be verified and stored in IndexedDB; accessibility preferences and offline assets use browser storage/cache. Storage may be cleared or evicted. Export only explicitly approved information.
- The repository also contains server prompt-generation endpoints. If a hosted endpoint is used, the prompt is sent to the server. The HTTP request serializer records request ID, method, path (without query) and response status; it does not include request bodies. This is a code observation, not a verified guarantee about deployed logs or all middleware.
- Network requests may occur for initial installation, updates and downloads. Optional browser speech may transmit audio to the browser/vendor. Hosting providers may collect request metadata; deployed configuration, retention and third-party traffic have not been audited in this pass.
- Do not submit sensitive information. No zero-knowledge, zero-logging or universal offline guarantee is made. Self-hosters should review their own configuration, backups, access controls and provider practices.

## Proposed merchandise

The Morgan Company Founder’s Collection is proposed merchandise, not an available store. A Printify Pop-Up Store is not configured or linked. Product specifications, availability, fulfillment, returns and any external store’s privacy terms remain unverified. This website has no merchandise checkout, cart, account or payment processing. The project name does not assert legal formation.

## Device and research limits

Local inference and benchmarks consume resources. Stop work if a device becomes uncomfortably hot or unstable. Battery, energy and thermal figures remain unknown unless measured on physical hardware. Synthetic test results and file sizes do not establish real-world accuracy or energy savings.

## License

The existing [MIT License](LICENSE) applies to project code. Its copyright notice remains unchanged. Model weights, datasets and artwork may have separate terms; see the applicable declarations, including [pilot corpus](archon/data/README.md). This notice does not relicense them or amend the license. It is a research disclosure, not legal advice or a guarantee of liability immunity.

See [engineering standard](docs/engineering/README.md).
