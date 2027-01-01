# Local reproduction — R4 synthetic transport reference

- Date: 2027-01-01
- Branch at start: `research/amca-r4-readiness-sprint`
- Starting commit: `e6c7ddeca725f96cdc75ef27e82b1aef6688eb0b`
- Pinned AMCA reference commit: `fc6ae4f646f3ed6db1ea30fb984e6f4380f56db1`

## Imported payload

The three supplied files were written verbatim into this isolated directory.
Their exact byte counts and SHA-256 values match the inline payload:

| File | Bytes | SHA-256 |
|---|---:|---|
| `README.md` | 3,477 | `cba647e55fdcf59cc83d5761f733417aee034073302145de07f681643425cc10` |
| `r4_mock_transport.py` | 3,378 | `a585ffebdd676ce8be3ab88e854e66c6a1926e0c1651cd85eb50358107988231` |
| `test_r4_mock_transport.py` | 5,236 | `1fa329b9afb26c9e8c9cd6d1b36f092b41a0ee4d8e68c3ecbf39eddb88a7f6a3` |

The local commit object for the pinned reference is available. The current
`amca_v01_harness.py`, `amca_governance_reference.py`, and `r4-proposal.json`
hashes match their contents at that commit. The fixture is the existing frozen
overfit fixture, not held-out or development data.

| Existing input | Bytes | SHA-256 |
|---|---:|---|
| `amca_v01_harness.py` | 18,727 | `2447132819dc51c221d21e13689651568513241a3a7aeb7c9c715f3001040083` |
| `amca_governance_reference.py` | 8,962 | `ceb97b7cb745ffa6acd13496af57dfee83690eae3038847b7c37f61e9ac75095` |
| `r4-proposal.json` | 1,995 | `7c7320aefa715a0150e6437b8ce73972c26d86fe36cd735f7f7b3b7e2f651d5a` |
| Frozen overfit fixture | 3,192 | `046c91ad930fe8f2e3a79dc89c51c60fef0a66efac36c96bc5f6c82147a04f9c` |

## Fresh test result

Command:

```sh
A="$PWD/docs/research/artifacts/2026-12-30-amca-v01"
REF="$PWD/docs/research/artifacts/2027-01-01-amca-r4/reference-transport-v1"
AMCA_REFERENCE_DIR="$A" PYTHONPATH="$A:$PWD" PYTHONDONTWRITEBYTECODE=1 \
  ./.pythonlibs/bin/python -B "$REF/test_r4_mock_transport.py"
```

| Runtime | Result | Exit |
|---|---:|---:|
| Python 3.13.18 | 18/18 PASS in 0.011 seconds | 0 |

The reference test module imported without importing `torch`. The 18 tests use
the explicitly target-informed synthetic canary in the supplied file; its
outcomes are test-oracle results, not model results. The test reports
`actual_inference_calls` as zero and `execution_authorized` as false.

These results are recorded separately from the existing 95/95 model-free
readiness suites. Several behaviors overlap with the 10 local adapter tests,
so the counts are not combined and no new aggregate pass total is claimed. The
existing readiness manifest and prior test files were not changed.

No model was imported or loaded, no inference or training occurred, and no
held-out or development-split data was accessed. No dependencies, cgroup
settings, remote refs, or deployment state were changed.
